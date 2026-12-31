import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

interface AuthUser {
  id: string;
  email: string;
  passwordHash: string;
  refreshHash: string | null;
  roles: string[];
}

interface JwtPayload {
  sub: string;
  email?: string;
  roles?: string[];
}

@Injectable()
export class AuthService {
  // Temporary in-memory user storage.
  private readonly users: AuthUser[] = [];

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) { }

  // Register a new user.
  async register(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = this.users.find(
      (user) => user.email === normalizedEmail,
    );

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(password);

    const user: AuthUser = {
      id: randomUUID(),
      email: normalizedEmail,
      passwordHash,
      refreshHash: null,
      roles: ['user'],
    };

    this.users.push(user);

    return this.toSafeUser(user);
  }

  // Login an existing user.
  async login(email: string, password: string) {
    const normalizedEmail = email.toLowerCase().trim();

    const user = this.users.find(
      (item) => item.email === normalizedEmail,
    );

    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueTokenPair(user);
  }

  // Generate access and refresh tokens.
  private async issueTokenPair(user: AuthUser) {
    const accessSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');

    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        roles: user.roles,
      },
      {
        secret: accessSecret,
        expiresIn: '15m',
        algorithm: 'HS256',
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        jti: randomUUID(),
      },
      {
        secret: refreshSecret,
        expiresIn: '7d',
        algorithm: 'HS256',
      },
    );

    // Store only the hash of the refresh token.
    user.refreshHash = await argon2.hash(refreshToken);

    return {
      user: this.toSafeUser(user),
      accessToken,
      refreshToken,
    };
  }

  // Refresh and rotate tokens.
  async refresh(refreshToken: string) {
    try {
      const refreshSecret =
        this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

      const payload = await this.jwtService.verifyAsync<JwtPayload>(
        refreshToken,
        {
          secret: refreshSecret,
          algorithms: ['HS256'],
        },
      );

      const user = this.users.find(
        (item) => item.id === payload.sub,
      );

      if (
        !user ||
        !user.refreshHash ||
        !(await argon2.verify(user.refreshHash, refreshToken))
      ) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      return this.issueTokenPair(user);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  // Logout by removing the stored refresh token hash.
  async logout(userId: string) {
    const user = this.users.find((item) => item.id === userId);

    if (user) {
      user.refreshHash = null;
    }

    return { message: 'Logged out successfully' };
  }

  // Find a user by ID.
  findById(userId: string) {
    const user = this.users.find((item) => item.id === userId);

    return user ? this.toSafeUser(user) : null;
  }

  // Never return passwordHash or refreshHash.
  private toSafeUser(user: AuthUser) {
    return {
      id: user.id,
      email: user.email,
      roles: user.roles,
    };
  }
}
