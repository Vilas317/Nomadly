import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import {
  AccountStatus,
  ConnectionStatus,
  Prisma,
  ProfileVisibility,
} from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";

const connectionSelect = {
  id: true,
  userAId: true,
  userBId: true,
  requestedById: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  respondedAt: true,
  userA: {
    select: {
      id: true,
      profile: {
        select: {
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  },
  userB: {
    select: {
      id: true,
      profile: {
        select: {
          username: true,
          displayName: true,
          avatarUrl: true,
        },
      },
    },
  },
} satisfies Prisma.ConnectionSelect;

@Injectable()
export class ConnectionsService {
  constructor(private readonly prisma: PrismaService) {}

  // Send a connection request
  async sendRequest(requesterId: string, username: string) {
    const target = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username.trim(),
          mode: "insensitive",
        },
        visibility: {
          in: [ProfileVisibility.PUBLIC, ProfileVisibility.UNLISTED],
        },
        user: {
          is: { status: AccountStatus.ACTIVE },
        },
      },
      select: { userId: true },
    });

    if (!target) {
      throw new NotFoundException("Profile not found");
    }

    const receiverId = target.userId;

    if (requesterId === receiverId) {
      throw new BadRequestException(
        "You cannot connect with yourself",
      );
    }

    const [userAId, userBId] = [requesterId, receiverId].sort();

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const blocked = await tx.block.findFirst({
              where: {
                OR: [
                  {
                    blockerId: requesterId,
                    blockedId: receiverId,
                  },
                  {
                    blockerId: receiverId,
                    blockedId: requesterId,
                  },
                ],
              },
              select: { id: true },
            });

            if (blocked) {
              throw new NotFoundException("Profile not found");
            }

            const existing = await tx.connection.findUnique({
              where: {
                userAId_userBId: { userAId, userBId },
              },
              select: connectionSelect,
            });

            if (existing?.status === ConnectionStatus.ACCEPTED) {
              throw new ConflictException(
                "You are already connected",
              );
            }

            if (existing?.status === ConnectionStatus.PENDING) {
              return existing;
            }

            const connection = existing
              ? await tx.connection.update({
                  where: { id: existing.id },
                  data: {
                    status: ConnectionStatus.PENDING,
                    requestedById: requesterId,
                    respondedAt: null,
                  },
                  select: connectionSelect,
                })
              : await tx.connection.create({
                  data: {
                    userAId,
                    userBId,
                    requestedById: requesterId,
                    status: ConnectionStatus.PENDING,
                  },
                  select: connectionSelect,
                });

            await tx.notification.create({
              data: {
                userId: receiverId,
                type: "CONNECTION_REQUEST",
                title: "New connection request",
                body: "Someone wants to connect with you.",
                data: { connectionId: connection.id },
              },
            });

            return connection;
          },
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error) {
        const retryable =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          (error.code === "P2034" || error.code === "P2002");

        if (retryable && attempt < 2) {
          continue;
        }

        if (retryable) {
          throw new ConflictException(
            "A connection request is being processed. Please try again.",
          );
        }

        throw error;
      }
    }

    throw new ConflictException(
      "Please try sending the request again.",
    );
  }

  // Get accepted connections
  async getConnections(userId: string) {
    const blockedUserIds = await this.getBlockedUserIds(userId);

    return this.prisma.connection.findMany({
      where: {
        OR: [{ userAId: userId }, { userBId: userId }],
        status: ConnectionStatus.ACCEPTED,
        AND: [
          { userAId: { notIn: blockedUserIds } },
          { userBId: { notIn: blockedUserIds } },
        ],
      },
      select: connectionSelect,
      orderBy: { updatedAt: "desc" },
    });
  }

  // Get incoming connection requests
  async getIncomingRequests(userId: string) {
    const blockedUserIds = await this.getBlockedUserIds(userId);

    return this.prisma.connection.findMany({
      where: {
        OR: [{ userAId: userId }, { userBId: userId }],
        status: ConnectionStatus.PENDING,
        requestedById: { not: userId },
        AND: [
          { userAId: { notIn: blockedUserIds } },
          { userBId: { notIn: blockedUserIds } },
        ],
      },
      select: connectionSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  // Get outgoing connection requests
  async getOutgoingRequests(userId: string) {
    const blockedUserIds = await this.getBlockedUserIds(userId);

    return this.prisma.connection.findMany({
      where: {
        requestedById: userId,
        status: ConnectionStatus.PENDING,
        AND: [
          { userAId: { notIn: blockedUserIds } },
          { userBId: { notIn: blockedUserIds } },
        ],
      },
      select: connectionSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  // Accept a connection request
  async acceptRequest(userId: string, connectionId: string) {
    return this.prisma.$transaction(async (tx) => {
      const connection = await tx.connection.findUnique({
        where: { id: connectionId },
      });

      if (
        !connection ||
        (connection.userAId !== userId &&
          connection.userBId !== userId)
      ) {
        throw new NotFoundException(
          "Connection request not found",
        );
      }

      if (connection.requestedById === userId) {
        throw new BadRequestException(
          "You cannot accept your own request",
        );
      }

      const result = await tx.connection.updateMany({
        where: {
          id: connectionId,
          status: ConnectionStatus.PENDING,
          requestedById: connection.requestedById,
          OR: [{ userAId: userId }, { userBId: userId }],
        },
        data: {
          status: ConnectionStatus.ACCEPTED,
          respondedAt: new Date(),
        },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          "This request is no longer pending",
        );
      }

      const updated = await tx.connection.findUniqueOrThrow({
        where: { id: connectionId },
        select: connectionSelect,
      });

      await tx.notification.create({
        data: {
          userId: connection.requestedById,
          type: "CONNECTION_ACCEPTED",
          title: "Connection request accepted",
          body: "Your connection request was accepted.",
          data: { connectionId },
        },
      });

      return updated;
    });
  }

  // Reject a connection request
  async rejectRequest(userId: string, connectionId: string) {
    const connection = await this.prisma.connection.findUnique({
      where: { id: connectionId },
    });

    if (
      !connection ||
      (connection.userAId !== userId &&
        connection.userBId !== userId)
    ) {
      throw new NotFoundException(
        "Connection request not found",
      );
    }

    if (connection.requestedById === userId) {
      throw new BadRequestException(
        "You cannot reject your own request",
      );
    }

    const result = await this.prisma.connection.updateMany({
      where: {
        id: connectionId,
        status: ConnectionStatus.PENDING,
        requestedById: connection.requestedById,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      data: {
        status: ConnectionStatus.REJECTED,
        respondedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new ConflictException(
        "This request is no longer pending",
      );
    }

    return this.prisma.connection.findUniqueOrThrow({
      where: { id: connectionId },
      select: connectionSelect,
    });
  }

  // Remove an accepted connection
  async removeConnection(userId: string, connectionId: string) {
    const result = await this.prisma.connection.deleteMany({
      where: {
        id: connectionId,
        status: ConnectionStatus.ACCEPTED,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
    });

    if (result.count !== 1) {
      throw new NotFoundException(
        "Accepted connection not found or already removed",
      );
    }

    return {
      message: "Connection removed successfully",
    };
  }

  // Cancel an outgoing connection request
  async cancelRequest(userId: string, connectionId: string) {
    const connection = await this.prisma.connection.findUnique({
      where: { id: connectionId },
    });

    if (
      !connection ||
      (connection.userAId !== userId &&
        connection.userBId !== userId)
    ) {
      throw new NotFoundException(
        "Connection request not found",
      );
    }

    if (connection.requestedById !== userId) {
      throw new BadRequestException(
        "Only the requester can cancel this request",
      );
    }

    const result = await this.prisma.connection.updateMany({
      where: {
        id: connectionId,
        status: ConnectionStatus.PENDING,
        requestedById: userId,
      },
      data: {
        status: ConnectionStatus.CANCELLED,
        respondedAt: null,
      },
    });

    if (result.count !== 1) {
      throw new ConflictException(
        "This request is no longer pending",
      );
    }

    return this.prisma.connection.findUniqueOrThrow({
      where: { id: connectionId },
      select: connectionSelect,
    });
  }

  // Get connection status with another user
  async getConnectionStatus(userId: string, username: string) {
    const target = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username.trim(),
          mode: "insensitive",
        },
        visibility: {
          in: [ProfileVisibility.PUBLIC, ProfileVisibility.UNLISTED],
        },
        user: {
          is: { status: AccountStatus.ACTIVE },
        },
      },
      select: { userId: true },
    });

    if (!target || target.userId === userId) {
      throw new NotFoundException("Profile not found");
    }

    const [userAId, userBId] = [userId, target.userId].sort();

    const [blocked, connection] = await Promise.all([
      this.prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: target.userId },
            { blockerId: target.userId, blockedId: userId },
          ],
        },
        select: { id: true },
      }),

      this.prisma.connection.findUnique({
        where: {
          userAId_userBId: { userAId, userBId },
        },
        select: {
          id: true,
          status: true,
          requestedById: true,
        },
      }),
    ]);

    if (blocked) {
      return { status: "BLOCKED" };
    }

    if (!connection) {
      return { status: "NONE" };
    }

    return {
      ...connection,
      direction:
        connection.requestedById === userId
          ? "OUTGOING"
          : "INCOMING",
    };
  }

  // Get users blocked by or blocking the current user
  private async getBlockedUserIds(
    userId: string,
  ): Promise<string[]> {
    const blocks = await this.prisma.block.findMany({
      where: {
        OR: [
          { blockerId: userId },
          { blockedId: userId },
        ],
      },
      select: {
        blockerId: true,
        blockedId: true,
      },
    });

    return blocks.map((block) =>
      block.blockerId === userId
        ? block.blockedId
        : block.blockerId,
    );
  }
}