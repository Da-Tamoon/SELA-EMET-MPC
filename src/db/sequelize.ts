import { Sequelize, DataTypes } from 'sequelize';
import path from 'path';
import config from '../config/environment';

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: config.databasePath,
  logging: config.databaseLogging ? console.log : false,
  define: {
    timestamps: true,
    underscored: true,
  },
  foreign_keys: true,
});

export default sequelize;
