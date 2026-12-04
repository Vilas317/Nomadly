import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ConnectionsService } from "./connections.service";

type AuthedRequest = Request & {
  user: {
    id: string;
    sessionId: string;
  };
};

@Controller("connections")
@UseGuards(JwtAuthGuard)
export class ConnectionsController {
  constructor(
    private readonly connections: ConnectionsService,
  ) {}

  // Send a connection request
  @Post(":username")
  async sendRequest(
    @Req() request: AuthedRequest,
    @Param("username") username: string,
  ) {
    return {
      connection: await this.connections.sendRequest(
        request.user.id,
        username,
      ),
    };
  }

  // Get accepted connections
  @Get()
  async getConnections(@Req() request: AuthedRequest) {
    return {
      connections: await this.connections.getConnections(
        request.user.id,
      ),
    };
  }

  // Get incoming connection requests
  @Get("requests/incoming")
  async getIncomingRequests(@Req() request: AuthedRequest) {
    return {
      requests: await this.connections.getIncomingRequests(
        request.user.id,
      ),
    };
  }

  // Get outgoing connection requests
  @Get("requests/outgoing")
  async getOutgoingRequests(@Req() request: AuthedRequest) {
    return {
      requests: await this.connections.getOutgoingRequests(
        request.user.id,
      ),
    };
  }

  // Accept a connection request
  @Patch(":id/accept")
  async acceptRequest(
    @Req() request: AuthedRequest,
    @Param("id") connectionId: string,
  ) {
    return {
      connection: await this.connections.acceptRequest(
        request.user.id,
        connectionId,
      ),
    };
  }

  // Reject a connection request
  @Patch(":id/reject")
  async rejectRequest(
    @Req() request: AuthedRequest,
    @Param("id") connectionId: string,
  ) {
    return {
      connection: await this.connections.rejectRequest(
        request.user.id,
        connectionId,
      ),
    };
  }

  // Cancel an outgoing connection request
  @Delete(":id")
  async cancelRequest(
    @Req() request: AuthedRequest,
    @Param("id") connectionId: string,
  ) {
    return {
      connection: await this.connections.cancelRequest(
        request.user.id,
        connectionId,
      ),
    };
  }

  // Remove an accepted connection
  @Delete(":id/remove")
  async removeConnection(
    @Req() request: AuthedRequest,
    @Param("id") connectionId: string,
  ) {
    return this.connections.removeConnection(
      request.user.id,
      connectionId,
    );
  }

  // Get connection status with another user
  @Get("status/:username")
  async getConnectionStatus(
    @Req() request: AuthedRequest,
    @Param("username") username: string,
  ) {
    return {
      connection: await this.connections.getConnectionStatus(
        request.user.id,
        username,
      ),
    };
  }
}