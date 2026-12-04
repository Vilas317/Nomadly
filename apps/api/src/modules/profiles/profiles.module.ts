import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AuthModule } from "../auth/auth.module";
import { AvatarStorageService } from "./avatar-storage.service";
import { ProfilesController } from "./profiles.controller";
import { ProfilesService } from "./profiles.service";
import { PublicProfilesController } from "./public-profiles.controller";
import { PublicProfilesService } from "./public-profiles.service";

@Module({
  imports: [AuthModule, JwtModule.register({})],
  controllers: [ProfilesController, PublicProfilesController],
  providers: [ProfilesService, PublicProfilesService, AvatarStorageService],
})
export class ProfilesModule {}
