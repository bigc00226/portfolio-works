import { Module } from '@nestjs/common';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import { BillingResolver } from './billing.resolver.js';
import { createContext, SqlCountPlugin } from './context.js';
import { DbService } from './db.service.js';
import { DevController } from './dev.controller.js';
import { Loaders } from './loaders.js';
import { ReportsResolver } from './reports.resolver.js';
import { StoresResolver } from './stores.resolver.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: 'schema.gql', // コードファースト：クラスとデコレーターからスキーマを書き出す
      sortSchema: true,
      context: createContext,
    }),
  ],
  controllers: process.env.NODE_ENV === 'production' ? [] : [DevController],
  providers: [DbService, SqlCountPlugin, Loaders, StoresResolver, ReportsResolver, BillingResolver],
})
export class AppModule {}
