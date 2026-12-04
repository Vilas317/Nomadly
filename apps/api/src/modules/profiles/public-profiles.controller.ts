
import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
} from "@nestjs/common";
import { PublicProfilesService } from "./public-profiles.service";
import { DiscoverProfilesDto } from "./dto/discover-profiles.dto";

@Controller("public/profiles")
export class PublicProfilesController {
  constructor(private readonly publicProfiles: PublicProfilesService) {}

  @Get()
  @Header("Cache-Control", "private, no-store")
  discoverProfiles(@Query() query: DiscoverProfilesDto) {
    return this.publicProfiles.discoverProfiles(query);
  }

  @Get(":username")
  @Header("Cache-Control", "private, no-store")
  async getPublicProfile(@Param("username") username: string) {
    if (
      username.length < 3 ||
      username.length > 24 ||
      !/^[a-zA-Z0-9_]+$/.test(username)
    ) {
      throw new NotFoundException("Profile not found");
    }

    return {
      profile: await this.publicProfiles.getPublicProfile(username),
    };
  }
}
