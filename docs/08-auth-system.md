# Component Deep-Dive: Authentication & Authorization

## Overview

The auth system handles user registration, login, session management, and role-based access control. Uses JWT tokens with refresh token rotation.

---

## 1. Backend Implementation

### 1.1 Auth Service

```typescript
// src/services/auth-service.ts
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { nanoid } from 'nanoid';
import { db } from '../db';
import { redis } from '../redis';
import { emailService } from './email-service';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const REFRESH_TOKEN_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface TokenPayload {
  userId: string;
  email: string;
  orgId?: string;
  type: 'access' | 'refresh';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class AuthService {
  /**
   * Register a new user
   */
  async register(input: RegisterInput): Promise<{ user: User; tokens: AuthTokens }> {
    // Check if email already exists
    const existing = await db.users.findByEmail(input.email.toLowerCase());
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    // Validate password strength
    this.validatePassword(input.password);

    // Hash password
    const passwordHash = await bcrypt.hash(input.password, 12);

    // Create user
    const user = await db.users.create({
      email: input.email.toLowerCase(),
      passwordHash,
      displayName: input.displayName,
      emailVerified: false,
    });

    // Generate tokens
    const tokens = await this.generateTokens(user);

    // Send verification email
    await this.sendVerificationEmail(user);

    return { user, tokens };
  }

  /**
   * Login with email and password
   */
  async login(input: LoginInput): Promise<{ user: User; tokens: AuthTokens }> {
    const user = await db.users.findByEmail(input.email.toLowerCase());
    
    if (!user) {
      // Use same error for both cases to prevent email enumeration
      throw new UnauthorizedError('Invalid email or password');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const remainingMinutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedError(`Account locked. Try again in ${remainingMinutes} minutes`);
    }

    // Verify password
    const isValid = await bcrypt.compare(input.password, user.passwordHash);
    
    if (!isValid) {
      // Increment failed attempts
      await this.handleFailedLogin(user);
      throw new UnauthorizedError('Invalid email or password');
    }

    // Reset failed attempts on successful login
    if (user.failedLoginAttempts > 0) {
      await db.users.update(user.id, {
        failedLoginAttempts: 0,
        lockedUntil: null,
      });
    }

    // Generate tokens
    const tokens = await this.generateTokens(user);

    // Update last login
    await db.users.update(user.id, { lastLoginAt: new Date() });

    return { user, tokens };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    // Verify refresh token
    const payload = await this.verifyToken(refreshToken, 'refresh');

    // Check if refresh token is in blacklist (logged out)
    const isBlacklisted = await redis.get(`blacklist:${refreshToken}`);
    if (isBlacklisted) {
      throw new UnauthorizedError('Token has been revoked');
    }

    // Get user
    const user = await db.users.findById(payload.userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    // Blacklist old refresh token (one-time use)
    await redis.set(`blacklist:${refreshToken}`, '1', 'EX', REFRESH_TOKEN_EXPIRY_MS / 1000);

    // Generate new tokens
    return this.generateTokens(user);
  }

  /**
   * Logout - invalidate refresh token
   */
  async logout(refreshToken: string): Promise<void> {
    await redis.set(`blacklist:${refreshToken}`, '1', 'EX', REFRESH_TOKEN_EXPIRY_MS / 1000);
  }

  /**
   * Logout from all devices
   */
  async logoutAll(userId: string): Promise<void> {
    // Increment token version to invalidate all existing tokens
    await db.users.update(userId, {
      tokenVersion: db.raw('token_version + 1'),
    });
  }

  /**
   * Verify access token
   */
  async verifyAccessToken(token: string): Promise<TokenPayload> {
    return this.verifyToken(token, 'access');
  }

  /**
   * Request password reset
   */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await db.users.findByEmail(email.toLowerCase());
    
    // Always return success to prevent email enumeration
    if (!user) {
      return;
    }

    // Generate reset token
    const resetToken = nanoid(32);
    const resetExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.users.update(user.id, {
      passwordResetToken: await bcrypt.hash(resetToken, 10),
      passwordResetExpiry: resetExpiry,
    });

    // Send reset email
    await emailService.sendPasswordResetEmail(user.email, resetToken);
  }

  /**
   * Reset password using token
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    this.validatePassword(newPassword);

    // Find user with valid reset token
    const users = await db.users.findWithResetToken();
    
    let matchedUser: User | null = null;
    for (const user of users) {
      if (user.passwordResetToken && await bcrypt.compare(token, user.passwordResetToken)) {
        matchedUser = user;
        break;
      }
    }

    if (!matchedUser || !matchedUser.passwordResetExpiry || matchedUser.passwordResetExpiry < new Date()) {
      throw new ValidationError('Invalid or expired reset token');
    }

    // Update password
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db.users.update(matchedUser.id, {
      passwordHash,
      passwordResetToken: null,
      passwordResetExpiry: null,
      tokenVersion: db.raw('token_version + 1'), // Invalidate all sessions
    });

    // Send confirmation email
    await emailService.sendPasswordChangedEmail(matchedUser.email);
  }

  /**
   * Verify email
   */
  async verifyEmail(token: string): Promise<void> {
    const user = await db.users.findByEmailVerificationToken(token);
    
    if (!user) {
      throw new ValidationError('Invalid verification token');
    }

    await db.users.update(user.id, {
      emailVerified: true,
      emailVerificationToken: null,
    });
  }

  /**
   * Change password (authenticated)
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await db.users.findById(userId);
    
    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      throw new ValidationError('Current password is incorrect');
    }

    this.validatePassword(newPassword);

    // Update password
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await db.users.update(userId, {
      passwordHash,
      tokenVersion: db.raw('token_version + 1'),
    });
  }

  // Private helper methods

  private async generateTokens(user: User): Promise<AuthTokens> {
    const commonPayload = {
      userId: user.id,
      email: user.email,
      orgId: user.primaryOrgId,
      tokenVersion: user.tokenVersion,
    };

    // Generate access token
    const accessToken = await new SignJWT({ ...commonPayload, type: 'access' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_EXPIRY)
      .sign(JWT_SECRET);

    // Generate refresh token
    const refreshToken = await new SignJWT({ ...commonPayload, type: 'refresh' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(REFRESH_TOKEN_EXPIRY)
      .sign(JWT_SECRET);

    return {
      accessToken,
      refreshToken,
      expiresIn: 15 * 60, // 15 minutes in seconds
    };
  }

  private async verifyToken(token: string, expectedType: 'access' | 'refresh'): Promise<TokenPayload> {
    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);

      if (payload.type !== expectedType) {
        throw new UnauthorizedError('Invalid token type');
      }

      // Check token version
      const user = await db.users.findById(payload.userId as string);
      if (!user || user.tokenVersion !== payload.tokenVersion) {
        throw new UnauthorizedError('Token has been revoked');
      }

      return payload as unknown as TokenPayload;
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  private validatePassword(password: string): void {
    if (password.length < 8) {
      throw new ValidationError('Password must be at least 8 characters');
    }
    if (!/[A-Z]/.test(password)) {
      throw new ValidationError('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      throw new ValidationError('Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      throw new ValidationError('Password must contain at least one number');
    }
  }

  private async handleFailedLogin(user: User): Promise<void> {
    const attempts = (user.failedLoginAttempts || 0) + 1;
    const update: Partial<User> = { failedLoginAttempts: attempts };

    // Lock account after 5 failed attempts
    if (attempts >= 5) {
      update.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
      update.failedLoginAttempts = 0;
    }

    await db.users.update(user.id, update);
  }

  private async sendVerificationEmail(user: User): Promise<void> {
    const token = nanoid(32);
    
    await db.users.update(user.id, {
      emailVerificationToken: token,
    });

    await emailService.sendVerificationEmail(user.email, token);
  }
}
```

### 1.2 Authorization Service

```typescript
// src/services/authorization-service.ts
import { db } from '../db';

export type Permission = 
  | 'project:read'
  | 'project:write'
  | 'project:delete'
  | 'project:manage_members'
  | 'channel:read'
  | 'channel:write'
  | 'channel:delete'
  | 'message:read'
  | 'message:write'
  | 'message:delete_own'
  | 'message:delete_any'
  | 'task:read'
  | 'task:write'
  | 'task:delete'
  | 'file:read'
  | 'file:upload'
  | 'file:delete_own'
  | 'file:delete_any'
  | 'decision:read'
  | 'decision:write'
  | 'decision:delete'
  | 'note:read'
  | 'note:write'
  | 'note:delete';

export type OrgRole = 'owner' | 'admin' | 'member';
export type ProjectRole = 'owner' | 'admin' | 'member' | 'viewer';

// Role permission mappings
const ORG_ROLE_PERMISSIONS: Record<OrgRole, Permission[]> = {
  owner: [
    'project:read', 'project:write', 'project:delete', 'project:manage_members',
    // ... all permissions
  ],
  admin: [
    'project:read', 'project:write', 'project:manage_members',
    // ... most permissions except delete org
  ],
  member: [
    'project:read',
    // ... basic permissions
  ],
};

const PROJECT_ROLE_PERMISSIONS: Record<ProjectRole, Permission[]> = {
  owner: [
    'project:read', 'project:write', 'project:delete', 'project:manage_members',
    'channel:read', 'channel:write', 'channel:delete',
    'message:read', 'message:write', 'message:delete_own', 'message:delete_any',
    'task:read', 'task:write', 'task:delete',
    'file:read', 'file:upload', 'file:delete_own', 'file:delete_any',
    'decision:read', 'decision:write', 'decision:delete',
    'note:read', 'note:write', 'note:delete',
  ],
  admin: [
    'project:read', 'project:write', 'project:manage_members',
    'channel:read', 'channel:write', 'channel:delete',
    'message:read', 'message:write', 'message:delete_own', 'message:delete_any',
    'task:read', 'task:write', 'task:delete',
    'file:read', 'file:upload', 'file:delete_own', 'file:delete_any',
    'decision:read', 'decision:write', 'decision:delete',
    'note:read', 'note:write', 'note:delete',
  ],
  member: [
    'project:read',
    'channel:read', 'channel:write',
    'message:read', 'message:write', 'message:delete_own',
    'task:read', 'task:write',
    'file:read', 'file:upload', 'file:delete_own',
    'decision:read', 'decision:write',
    'note:read', 'note:write',
  ],
  viewer: [
    'project:read',
    'channel:read',
    'message:read',
    'task:read',
    'file:read',
    'decision:read',
    'note:read',
  ],
};

export class AuthorizationService {
  /**
   * Check if user has permission in organization
   */
  async hasOrgPermission(
    userId: string,
    orgId: string,
    permission: Permission
  ): Promise<boolean> {
    const membership = await db.orgMemberships.findOne({ userId, orgId });
    
    if (!membership) {
      return false;
    }

    const rolePermissions = ORG_ROLE_PERMISSIONS[membership.role as OrgRole];
    return rolePermissions?.includes(permission) ?? false;
  }

  /**
   * Check if user has permission in project
   */
  async hasProjectPermission(
    userId: string,
    projectId: string,
    permission: Permission
  ): Promise<boolean> {
    const membership = await db.projectMemberships.findOne({ userId, projectId });
    
    if (!membership) {
      return false;
    }

    const rolePermissions = PROJECT_ROLE_PERMISSIONS[membership.role as ProjectRole];
    return rolePermissions?.includes(permission) ?? false;
  }

  /**
   * Get user's role in project
   */
  async getProjectRole(userId: string, projectId: string): Promise<ProjectRole | null> {
    const membership = await db.projectMemberships.findOne({ userId, projectId });
    return membership?.role as ProjectRole ?? null;
  }

  /**
   * Get user's permissions in project
   */
  async getProjectPermissions(userId: string, projectId: string): Promise<Permission[]> {
    const role = await this.getProjectRole(userId, projectId);
    if (!role) {
      return [];
    }
    return PROJECT_ROLE_PERMISSIONS[role];
  }

  /**
   * Assert user has permission (throws if not)
   */
  async assertProjectPermission(
    userId: string,
    projectId: string,
    permission: Permission
  ): Promise<void> {
    const hasPermission = await this.hasProjectPermission(userId, projectId, permission);
    if (!hasPermission) {
      throw new ForbiddenError(`Missing permission: ${permission}`);
    }
  }

  /**
   * Check if user can access channel
   */
  async canAccessChannel(userId: string, channelId: string): Promise<boolean> {
    const channel = await db.channels.findById(channelId);
    if (!channel) {
      return false;
    }

    return this.hasProjectPermission(userId, channel.projectId, 'channel:read');
  }

  /**
   * Check if user can access file
   */
  async canAccessFile(userId: string, fileId: string): Promise<boolean> {
    const file = await db.files.findById(fileId);
    if (!file) {
      return false;
    }

    return this.hasProjectPermission(userId, file.projectId, 'file:read');
  }

  /**
   * Check if user can delete message
   */
  async canDeleteMessage(userId: string, messageId: string): Promise<boolean> {
    const message = await db.messages.findById(messageId);
    if (!message) {
      return false;
    }

    const channel = await db.channels.findById(message.channelId);
    if (!channel) {
      return false;
    }

    // Check if user is message author
    if (message.userId === userId) {
      return this.hasProjectPermission(userId, channel.projectId, 'message:delete_own');
    }

    // Check if user can delete any message
    return this.hasProjectPermission(userId, channel.projectId, 'message:delete_any');
  }
}
```

### 1.3 Auth Middleware

```typescript
// src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth-service';

const authService = new AuthService();

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        orgId?: string;
      };
    }
  }
}

/**
 * Require authentication middleware
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const token = authHeader.substring(7);
    const payload = await authService.verifyAccessToken(token);

    req.user = {
      id: payload.userId,
      email: payload.email,
      orgId: payload.orgId,
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Optional auth middleware - doesn't fail if no token
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = await authService.verifyAccessToken(token);
      
      req.user = {
        id: payload.userId,
        email: payload.email,
        orgId: payload.orgId,
      };
    }
  } catch {
    // Ignore errors for optional auth
  }
  
  next();
}

/**
 * Rate limiting middleware
 */
export function rateLimit(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = `${options.keyPrefix || 'ratelimit'}:${req.ip}`;
    
    try {
      const current = await redis.incr(key);
      
      if (current === 1) {
        await redis.pexpire(key, options.windowMs);
      }
      
      if (current > options.maxRequests) {
        res.status(429).json({ error: 'Too many requests' });
        return;
      }
      
      res.setHeader('X-RateLimit-Limit', options.maxRequests);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, options.maxRequests - current));
      
      next();
    } catch (error) {
      // If rate limiting fails, allow request through
      next();
    }
  };
}
```

### 1.4 Auth API Routes

```typescript
// src/routes/auth.routes.ts
import { Router } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/auth-service';
import { validateBody } from '../middleware/validation';
import { requireAuth, rateLimit } from '../middleware/auth';

const router = Router();
const authService = new AuthService();

// Validation schemas
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().min(2).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const refreshSchema = z.object({
  refreshToken: z.string(),
});

const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(8),
});

const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8),
});

// Register
router.post(
  '/register',
  rateLimit({ windowMs: 60000, maxRequests: 5, keyPrefix: 'register' }),
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const { user, tokens } = await authService.register(req.body);

      res.status(201).json({
        data: {
          user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
          },
          ...tokens,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Login
router.post(
  '/login',
  rateLimit({ windowMs: 60000, maxRequests: 10, keyPrefix: 'login' }),
  validateBody(loginSchema),
  async (req, res, next) => {
    try {
      const { user, tokens } = await authService.login(req.body);

      res.json({
        data: {
          user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            emailVerified: user.emailVerified,
          },
          ...tokens,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Refresh tokens
router.post(
  '/refresh',
  validateBody(refreshSchema),
  async (req, res, next) => {
    try {
      const tokens = await authService.refreshTokens(req.body.refreshToken);
      res.json({ data: tokens });
    } catch (error) {
      next(error);
    }
  }
);

// Logout
router.post(
  '/logout',
  validateBody(refreshSchema),
  async (req, res, next) => {
    try {
      await authService.logout(req.body.refreshToken);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Logout all devices
router.post(
  '/logout-all',
  requireAuth,
  async (req, res, next) => {
    try {
      await authService.logoutAll(req.user!.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Request password reset
router.post(
  '/forgot-password',
  rateLimit({ windowMs: 60000, maxRequests: 3, keyPrefix: 'forgot' }),
  validateBody(z.object({ email: z.string().email() })),
  async (req, res, next) => {
    try {
      await authService.requestPasswordReset(req.body.email);
      // Always return success to prevent email enumeration
      res.json({ message: 'If an account exists, a reset email has been sent' });
    } catch (error) {
      next(error);
    }
  }
);

// Reset password
router.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  async (req, res, next) => {
    try {
      await authService.resetPassword(req.body.token, req.body.password);
      res.json({ message: 'Password reset successful' });
    } catch (error) {
      next(error);
    }
  }
);

// Change password (authenticated)
router.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      await authService.changePassword(
        req.user!.id,
        req.body.currentPassword,
        req.body.newPassword
      );
      res.json({ message: 'Password changed successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Verify email
router.get(
  '/verify-email',
  async (req, res, next) => {
    try {
      const { token } = req.query;
      if (typeof token !== 'string') {
        return res.status(400).json({ error: 'Invalid token' });
      }
      
      await authService.verifyEmail(token);
      res.json({ message: 'Email verified successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Get current user
router.get(
  '/me',
  requireAuth,
  async (req, res, next) => {
    try {
      const user = await db.users.findById(req.user!.id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        data: {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 Auth Store (Zustand)

```typescript
// src/stores/auth-store.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { api } from '../lib/api-client';

interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  emailVerified: boolean;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Actions
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshTokens: () => Promise<boolean>;
  updateUser: (user: Partial<User>) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: true,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        
        try {
          const response = await api.auth.login({ email, password });
          const { user, accessToken, refreshToken } = response.data;

          set({
            user,
            accessToken,
            refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      register: async (email: string, password: string, displayName: string) => {
        set({ isLoading: true });
        
        try {
          const response = await api.auth.register({ email, password, displayName });
          const { user, accessToken, refreshToken } = response.data;

          set({
            user,
            accessToken,
            refreshToken,
            isAuthenticated: true,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        const { refreshToken } = get();
        
        try {
          if (refreshToken) {
            await api.auth.logout({ refreshToken });
          }
        } catch {
          // Ignore logout errors
        }

        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        });
      },

      refreshTokens: async () => {
        const { refreshToken } = get();
        
        if (!refreshToken) {
          return false;
        }

        try {
          const response = await api.auth.refresh({ refreshToken });
          const { accessToken, refreshToken: newRefreshToken } = response.data;

          set({
            accessToken,
            refreshToken: newRefreshToken,
          });

          return true;
        } catch {
          // Token refresh failed, logout
          get().logout();
          return false;
        }
      },

      updateUser: (userData: Partial<User>) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        }));
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// Token refresh interceptor setup
let refreshPromise: Promise<boolean> | null = null;

export async function ensureValidToken(): Promise<string | null> {
  const state = useAuthStore.getState();
  
  if (!state.accessToken) {
    return null;
  }

  // Check if token is expired (decode and check exp)
  try {
    const payload = JSON.parse(atob(state.accessToken.split('.')[1]));
    const expiresAt = payload.exp * 1000;
    
    // Refresh if expires in less than 2 minutes
    if (expiresAt - Date.now() < 2 * 60 * 1000) {
      // Prevent multiple simultaneous refresh calls
      if (!refreshPromise) {
        refreshPromise = state.refreshTokens().finally(() => {
          refreshPromise = null;
        });
      }
      
      await refreshPromise;
      return useAuthStore.getState().accessToken;
    }
  } catch {
    // Token decode failed, try refresh
    await state.refreshTokens();
    return useAuthStore.getState().accessToken;
  }

  return state.accessToken;
}
```

### 2.2 Login Form

```tsx
// src/components/auth/login-form.tsx
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { useAuthStore } from '../../stores/auth-store';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';
  
  const { login } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setError(null);
    
    try {
      await login(data.email, data.password);
      router.push(redirect);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          {...register('email')}
        />
        {errors.email && (
          <p className="text-sm text-red-500">{errors.email.message}</p>
        )}
      </div>

      {/* Password */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/auth/forgot-password"
            className="text-sm text-blue-600 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {errors.password && (
          <p className="text-sm text-red-500">{errors.password.message}</p>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Submit */}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Sign in
      </Button>

      {/* Register link */}
      <p className="text-center text-sm text-gray-600">
        Don't have an account?{' '}
        <Link href="/auth/register" className="text-blue-600 hover:underline">
          Sign up
        </Link>
      </p>
    </form>
  );
}
```

### 2.3 Protected Route Component

```tsx
// src/components/auth/protected-route.tsx
'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '../../stores/auth-store';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
```

### 2.4 API Client with Auth

```typescript
// src/lib/api-client.ts
import { ensureValidToken, useAuthStore } from '../stores/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

class ApiClient {
  private async request<T>(
    method: string,
    path: string,
    options: {
      body?: any;
      params?: Record<string, string>;
      requireAuth?: boolean;
    } = {}
  ): Promise<T> {
    const { body, params, requireAuth = true } = options;

    // Build URL with query params
    let url = `${API_BASE}${path}`;
    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }

    // Build headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Add auth header if required
    if (requireAuth) {
      const token = await ensureValidToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      } else {
        // No valid token, redirect to login
        window.location.href = '/auth/login';
        throw new Error('Authentication required');
      }
    }

    // Make request
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    // Handle response
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Request failed' }));
      
      // Handle 401 specifically
      if (response.status === 401) {
        useAuthStore.getState().logout();
        window.location.href = '/auth/login';
      }
      
      throw new Error(error.message || error.error || 'Request failed');
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  // Auth endpoints (no auth required)
  auth = {
    login: (data: { email: string; password: string }) =>
      this.request<{ data: any }>('POST', '/auth/login', { body: data, requireAuth: false }),
    
    register: (data: { email: string; password: string; displayName: string }) =>
      this.request<{ data: any }>('POST', '/auth/register', { body: data, requireAuth: false }),
    
    refresh: (data: { refreshToken: string }) =>
      this.request<{ data: any }>('POST', '/auth/refresh', { body: data, requireAuth: false }),
    
    logout: (data: { refreshToken: string }) =>
      this.request<void>('POST', '/auth/logout', { body: data, requireAuth: false }),
    
    forgotPassword: (data: { email: string }) =>
      this.request<any>('POST', '/auth/forgot-password', { body: data, requireAuth: false }),
    
    resetPassword: (data: { token: string; password: string }) =>
      this.request<any>('POST', '/auth/reset-password', { body: data, requireAuth: false }),
    
    me: () =>
      this.request<{ data: any }>('GET', '/auth/me'),
  };

  // Other API methods...
  messages = {
    list: (params: any) => this.request<any>('GET', '/messages', { params }),
    send: (data: any) => this.request<any>('POST', '/messages', { body: data }),
    // ...
  };

  tasks = {
    list: (params: any) => this.request<any>('GET', '/tasks', { params }),
    create: (data: any) => this.request<any>('POST', '/tasks', { body: data }),
    // ...
  };

  // ... other endpoints
}

export const api = new ApiClient();
```
