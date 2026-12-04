import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { BlocksService } from "./blocks.service";

type AuthedRequest = Request & {
  user: {
    id: string;
    sessionId: string;
  };
};

@Controller("blocks")
@UseGuards(JwtAuthGuard)
export class BlocksController {
  constructor(
    private readonly blocksService: BlocksService,
  ) {}

  // Block a user
  @Post(":username")
  async blockUser(
    @Req() request: AuthedRequest,
    @Param("username") username: string,
  ) {
    return this.blocksService.blockUser(request.user.id, username);
  }

  // Unblock a user
  @Delete(":username")
  async unblockUser(
    @Req() request: AuthedRequest,
    @Param("username") username: string,
  ) {
    return this.blocksService.unblockUser(request.user.id, username);
  }

  // List users blocked by the current user
  @Get()
  async getBlockedUsers(@Req() request: AuthedRequest) {
    return {
      blockedUsers: await this.blocksService.getBlockedUsers(
        request.user.id,
      ),
    };
  }

  // Check block status with another user
  @Get("status/:username")
  async getBlockStatus(
    @Req() request: AuthedRequest,
    @Param("username") username: string,
  ) {
    return {
      block: await this.blocksService.getBlockStatus(
        request.user.id,
        username,
      ),
    };
  }
}