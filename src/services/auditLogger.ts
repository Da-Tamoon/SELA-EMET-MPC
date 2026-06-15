import { AuditLog } from '../models';
import { AUDIT_ACTIONS } from '../config/constants';

/**
 * AuditLogger handles compliance and audit trail recording
 */
export class AuditLogger {
  /**
   * Log a store operation
   */
  async logStore(
    sessionId: string,
    secretId: string,
    ownerDid: string,
    threshold: number,
    totalShares: number
  ): Promise<void> {
    await AuditLog.create({
      sessionId,
      action: AUDIT_ACTIONS.STORE,
      participant: ownerDid,
      success: true,
      details: {
        secretId,
        threshold,
        totalShares,
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log a share retrieval
   */
  async logRetrieve(
    sessionId: string,
    secretId: string,
    participantDid: string,
    success: boolean = true,
    reason?: string
  ): Promise<void> {
    await AuditLog.create({
      sessionId,
      action: AUDIT_ACTIONS.RETRIEVE,
      participant: participantDid,
      success,
      details: {
        secretId,
        ...(reason && { reason }),
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log a restore (recovery) operation
   */
  async logRestore(
    sessionId: string,
    secretId: string,
    requestedBy: string,
    participants: string[],
    success: boolean = true,
    reason?: string
  ): Promise<void> {
    await AuditLog.create({
      sessionId,
      action: AUDIT_ACTIONS.RESTORE,
      participant: requestedBy,
      success,
      details: {
        secretId,
        participantCount: participants.length,
        participants,
        ...(reason && { reason }),
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log validation failure
   */
  async logValidationFailure(
    sessionId: string,
    secretId: string,
    participant: string,
    reason: string
  ): Promise<void> {
    await AuditLog.create({
      sessionId,
      action: AUDIT_ACTIONS.VALIDATION_FAILED,
      participant,
      success: false,
      details: {
        secretId,
        reason,
      },
      timestamp: new Date(),
    });
  }

  /**
   * Log share access
   */
  async logShareAccessed(
    sessionId: string,
    secretId: string,
    participantDid: string,
    shareIndex: number
  ): Promise<void> {
    await AuditLog.create({
      sessionId,
      action: AUDIT_ACTIONS.SHARE_ACCESSED,
      participant: participantDid,
      success: true,
      details: {
        secretId,
        shareIndex,
      },
      timestamp: new Date(),
    });
  }

  /**
   * Get audit trail for a secret
   */
  async getAuditTrail(secretId: string): Promise<any[]> {
    const logs = await AuditLog.findAll({
      where: { sessionId: secretId },
      order: [['timestamp', 'ASC']],
      limit: 1000, // Prevent unbounded queries
    });

    return logs.map((log) => ({
      timestamp: log.timestamp.toISOString(),
      action: log.action,
      participant: log.participant,
      success: log.success,
      details: log.details,
    }));
  }

  /**
   * Get recent operations by participant
   */
  async getParticipantHistory(participantDid: string, limit: number = 100): Promise<any[]> {
    const logs = await AuditLog.findAll({
      where: { participant: participantDid },
      order: [['timestamp', 'DESC']],
      limit,
    });

    return logs.map((log) => ({
      timestamp: log.timestamp.toISOString(),
      action: log.action,
      sessionId: log.sessionId,
      success: log.success,
      details: log.details,
    }));
  }

  /**
   * Count failed operations (for security monitoring)
   */
  async countFailedOperations(
    action: string,
    minutes: number = 60
  ): Promise<number> {
    const since = new Date(Date.now() - minutes * 60 * 1000);

    const count = await AuditLog.count({
      where: {
        action,
        success: false,
        timestamp: {
          [require('sequelize').Op.gte]: since,
        },
      },
    });

    return count;
  }

  /**
   * Export audit logs for compliance
   */
  async exportAuditLogs(startDate: Date, endDate: Date): Promise<any[]> {
    const logs = await AuditLog.findAll({
      where: {
        timestamp: {
          [require('sequelize').Op.between]: [startDate, endDate],
        },
      },
      order: [['timestamp', 'ASC']],
    });

    return logs.map((log) => ({
      timestamp: log.timestamp.toISOString(),
      action: log.action,
      participant: log.participant,
      sessionId: log.sessionId,
      success: log.success,
      details: log.details,
    }));
  }
}

export default new AuditLogger();
