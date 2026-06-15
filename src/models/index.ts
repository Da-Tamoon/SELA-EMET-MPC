import { DataTypes, Model } from 'sequelize';
import sequelize from '../db/sequelize';

export class RecoveryVault extends Model {
  declare id: number;
  declare vaultId: string;
  declare secretId: string;
  declare credentialHash: string;
  declare credentialData: string;
  declare threshold: number;
  declare totalShares: number;
  declare ownerDid: string;
  declare createdAt: Date;
  declare updatedAt: Date;
  declare expiresAt: Date | null;
}

RecoveryVault.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    vaultId: {
      type: DataTypes.STRING(36),
      unique: true,
      allowNull: false,
    },
    secretId: {
      type: DataTypes.STRING(36),
      unique: true,
      allowNull: false,
      index: true,
    },
    credentialHash: {
      type: DataTypes.STRING(64),
      allowNull: false,
      comment: 'Hash of original credential for verification',
    },
    credentialData: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Serialized encrypted credential',
    },
    threshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 't in t-of-n threshold scheme',
    },
    totalShares: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'n in t-of-n threshold scheme',
    },
    ownerDid: {
      type: DataTypes.STRING(256),
      allowNull: false,
      index: true,
      comment: 'DID of credential owner',
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Optional vault expiration timestamp',
    },
  },
  {
    sequelize,
    tableName: 'recovery_vaults',
    timestamps: true,
  }
);

export class MpcShare extends Model {
  declare id: number;
  declare vaultId: string;
  declare participantDid: string;
  declare encryptedShare: string;
  declare shareIndex: number;
  declare proofOfValidity: string | null;
  declare accessedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

MpcShare.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    vaultId: {
      type: DataTypes.STRING(36),
      allowNull: false,
      references: {
        model: RecoveryVault,
        key: 'vaultId',
      },
      index: true,
      field: 'vault_id',
    },
    participantDid: {
      type: DataTypes.STRING(256),
      allowNull: false,
      index: true,
      comment: 'DID of share recipient',
      field: 'participant_did',
    },
    encryptedShare: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Encrypted Shamir secret share',
      field: 'encrypted_share',
    },
    shareIndex: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'x-coordinate in Shamir polynomial',
      field: 'share_index',
    },
    proofOfValidity: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Schnorr proof or similar proof of share validity',
      field: 'proof_of_validity',
    },
    accessedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: 'Timestamp when share was retrieved',
      field: 'accessed_at',
    },
  },
  {
    sequelize,
    tableName: 'mpc_shares',
    timestamps: true,
    indexes: [
      {
        fields: ['vault_id', 'participant_did'],
        unique: true,
      },
    ],
  }
);

export class RecoverySession extends Model {
  declare id: number;
  declare sessionId: string;
  declare vaultId: string;
  declare requestedBy: string;
  declare sharesProvided: number;
  declare threshold: number;
  declare status: 'pending' | 'complete' | 'expired' | 'failed';
  declare startedAt: Date;
  declare completedAt: Date | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

RecoverySession.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    sessionId: {
      type: DataTypes.STRING(36),
      unique: true,
      allowNull: false,
      index: true,
    },
    vaultId: {
      type: DataTypes.STRING(36),
      allowNull: false,
      references: {
        model: RecoveryVault,
        key: 'vaultId',
      },
      index: true,
    },
    requestedBy: {
      type: DataTypes.STRING(256),
      allowNull: false,
      comment: 'DID requesting recovery',
    },
    sharesProvided: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Count of valid shares provided',
    },
    threshold: {
      type: DataTypes.INTEGER,
      allowNull: false,
      comment: 'Required number of shares for recovery',
    },
    status: {
      type: DataTypes.ENUM('pending', 'complete', 'expired', 'failed'),
      defaultValue: 'pending',
      index: true,
    },
    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'recovery_sessions',
    timestamps: true,
  }
);

export class AuditLog extends Model {
  declare id: number;
  declare sessionId: string;
  declare action: string;
  declare participant: string;
  declare success: boolean;
  declare details: Record<string, unknown> | null;
  declare timestamp: Date;
  declare createdAt: Date;
  declare updatedAt: Date;
}

AuditLog.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    sessionId: {
      type: DataTypes.STRING(36),
      allowNull: false,
      index: true,
    },
    action: {
      type: DataTypes.STRING(50),
      allowNull: false,
      index: true,
      comment: 'store|retrieve|restore|share_accessed|validation_failed',
    },
    participant: {
      type: DataTypes.STRING(256),
      allowNull: false,
      comment: 'Actor DID or system identifier',
    },
    success: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    details: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Additional metadata about the event',
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      index: true,
    },
  },
  {
    sequelize,
    tableName: 'audit_logs',
    timestamps: true,
  }
);

// Define associations
RecoveryVault.hasMany(MpcShare, {
  foreignKey: {
    name: 'vaultId',
    type: DataTypes.STRING(36),
  },
  sourceKey: 'vaultId',
});

MpcShare.belongsTo(RecoveryVault, {
  foreignKey: {
    name: 'vaultId',
    type: DataTypes.STRING(36),
  },
  targetKey: 'vaultId',
});

RecoveryVault.hasMany(RecoverySession, {
  foreignKey: {
    name: 'vaultId',
    type: DataTypes.STRING(36),
  },
  sourceKey: 'vaultId',
});

RecoverySession.belongsTo(RecoveryVault, {
  foreignKey: {
    name: 'vaultId',
    type: DataTypes.STRING(36),
  },
  targetKey: 'vaultId',
});
