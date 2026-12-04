import { Module } from "@nestjs/common";
import { BlocksModule } from "./modules/blocks/blocks.module";
import { HealthController } from "./health/health.controller";
import { AuthModule } from "./modules/auth/auth.module";
import { ConnectionsModule } from "./modules/connections/connections.module";
import { DestinationsModule } from "./modules/destinations/destinations.module";
import { ProfilesModule } from "./modules/profiles/profiles.module";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    DestinationsModule,
    ProfilesModule,
    ConnectionsModule,
    BlocksModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}