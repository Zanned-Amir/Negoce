import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Session } from './entities/session.entity';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import { sessionPaginationConfig } from './pagination/session.pagination';
import { Not, type Repository } from 'typeorm';
import { SESSION_REVOC_R } from './types/session.types';

type SessionOptions = {
  include_current_session?: boolean;
  current_session_id?: number | null;
};

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
  ) {}

  // ─── Guard ────────────────────────────────────────────────────────────────

  private shouldExcludeCurrent(
    include_current_session: boolean = true, // ← default: include current
    current_session_id: number | null = null, // ← default: no session
  ): current_session_id is number {
    return include_current_session === false && Number(current_session_id) > 0;
  }

  // ─── Admin Queries ────────────────────────────────────────────────────────

  async getSessions(query: PaginateQuery) {
    return await paginate<Session>(
      query,
      this.sessionRepository,
      sessionPaginationConfig,
    );
  }

  async getSessionById(id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id },
      relations: ['user'],
    });
    if (!session) {
      throw new NotFoundException(`Session with id ${id} not found`);
    }
    return session;
  }

  async getSessionsByUserId(user_id: number, query: PaginateQuery) {
    const queryBuilder = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.user_id = :user_id', { user_id });

    return await paginate<Session>(
      query,
      queryBuilder,
      sessionPaginationConfig,
    );
  }

  // ─── My Sessions (User) ───────────────────────────────────────────────────

  async getMySessions(user_id: number, query: PaginateQuery) {
    const queryBuilder = this.sessionRepository
      .createQueryBuilder('session')
      .where('session.user_id = :user_id', { user_id })
      .andWhere('session.is_active = :is_active', { is_active: true });

    return await paginate<Session>(query, queryBuilder, {
      ...sessionPaginationConfig,
      relations: [],
    });
  }

  async getMySession(user_id: number, session_id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id, is_active: true },
    });
    if (!session) {
      throw new NotFoundException(
        `Session with id ${session_id} not found or not active`,
      );
    }
    return session;
  }

  async getCurrentSession(user_id: number, session_id: number | null) {
    if (!session_id || session_id <= 0) {
      throw new NotFoundException('Current session not found');
    }

    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id },
      relations: ['user'],
    });

    if (!session) {
      throw new NotFoundException('Current session not found');
    }

    return session;
  }

  async revokeMySession(user_id: number, session_id: number) {
    const session = await this.sessionRepository.findOne({
      where: { id: session_id, user_id, is_active: true },
    });
    if (!session) {
      throw new NotFoundException(
        `Session with id ${session_id} not found or not active`,
      );
    }
    session.is_active = false;
    session.revoked_at = new Date();
    await this.sessionRepository.save(session);
    return session;
  }

  async revokeALLMySessions(user_id: number, current_session_id: number) {
    await this.sessionRepository.update(
      { user_id, id: Not(current_session_id) },
      {
        is_active: false,
        revoked_at: new Date(),
        revoke_reason: SESSION_REVOC_R.user_request,
      },
    );
    return true;
  }

  // ─── Admin Delete ─────────────────────────────────────────────────────────

  async deleteSessionById(id: number) {
    const result = await this.sessionRepository.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Session with id ${id} not found`);
    }
  }

  async deleteSessionsByUserId(user_id: number, options: SessionOptions = {}) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { user_id, id: Not(currentId) }
      : { user_id };

    const result = await this.sessionRepository.delete(where);
    if (!result.affected) {
      throw new NotFoundException(`No sessions found for user id ${user_id}`);
    }
  }

  async deleteAllSessions(options: SessionOptions = {}) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    if (this.shouldExcludeCurrent(includeCurrent, currentId)) {
      // currentId is narrowed to `number` here — safe to use directly
      await this.sessionRepository.delete({ id: Not(currentId) });
      return true;
    }

    await this.sessionRepository
      .createQueryBuilder()
      .delete()
      .from(Session)
      .execute();
    return true;
  }

  // ─── Admin Revoke ─────────────────────────────────────────────────────────

  async revokeSession(id: number, reason: string) {
    const session = await this.getSessionById(id);
    if (!session.is_active) {
      throw new NotFoundException(`Session with id ${id} is already revoked`);
    }
    session.is_active = false;
    session.revoked_at = new Date();
    session.revoke_reason = reason;
    await this.sessionRepository.save(session);
    return session;
  }

  async revokeSessionsByUserId(
    user_id: number,
    reason: string,
    options: SessionOptions = {},
  ) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { user_id, id: Not(currentId) }
      : { user_id };

    const sessions = await this.sessionRepository.find({ where });
    if (sessions.length === 0) {
      throw new NotFoundException(`No sessions found for user id ${user_id}`);
    }

    await this.sessionRepository.update(where, {
      is_active: false,
      revoked_at: new Date(),
      revoke_reason: reason,
    });
    return sessions;
  }

  async revokeAllSessions(options: SessionOptions = {}) {
    const currentId = options.current_session_id ?? null;
    const includeCurrent = options.include_current_session ?? true;

    const where = this.shouldExcludeCurrent(includeCurrent, currentId)
      ? { is_active: true, id: Not(currentId) }
      : { is_active: true };

    await this.sessionRepository.update(where, {
      is_active: false,
      revoked_at: new Date(),
      revoke_reason: SESSION_REVOC_R.system_cleanup,
    });
    return true;
  }

  // ─── Admin Unrevoke ───────────────────────────────────────────────────────

  async unrevokeSession(id: number) {
    const session = await this.getSessionById(id);
    if (session.is_active === true) {
      throw new NotFoundException(`Session with id ${id} is not revoked`);
    }
    session.is_active = true;
    session.revoked_at = null;
    session.revoke_reason = null;
    await this.sessionRepository.save(session);
    return session;
  }
}
