import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class BlocksService {
  constructor(private readonly prisma: PrismaService) {}

  async blockUser(blockerId: string, username: string) {
    const target = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username,
          mode: "insensitive",
        },
        // visibility: {
        //   in: ["PUBLIC", "UNLISTED"],
        // },
        user: {
          status: "ACTIVE",
        },
      },
      select: {
        userId: true,
        username: true,
      },
    });

    if (!target) {
      throw new NotFoundException("User not found");
    }

    if (target.userId === blockerId) {
      throw new ConflictException("You cannot block yourself");
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.block.findUnique({
        where: {
          blockerId_blockedId: {
            blockerId,
            blockedId: target.userId,
          },
        },
      });

      if (existing) {
        return {
          success: true,
          message: "User is already blocked",
        };
      }

      await tx.block.create({
        data: {
          blockerId,
          blockedId: target.userId,
        },
      });

      // Blocking removes any pending or accepted relationship.
      await tx.connection.deleteMany({
        where: {
          OR: [
            {
              userAId: blockerId,
              userBId: target.userId,
            },
            {
              userAId: target.userId,
              userBId: blockerId,
            },
          ],
        },
      });

      return {
        success: true,
        message: "User blocked successfully",
      };
    });
  }

  async unblockUser(blockerId: string, username: string) {
const target = await this.prisma.profile.findFirst({
  where: {
    username: {
      equals: username,
      mode: "insensitive",
    },
  },
  select: {
    userId: true,
  },
});

    if (!target) {
      throw new NotFoundException("User not found");
    }

    const result = await this.prisma.block.deleteMany({
      where: {
        blockerId,
        blockedId: target.userId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException("Block record not found");
    }

    return {
      success: true,
      message: "User unblocked successfully",
    };
  }

  async getBlockedUsers(userId: string) {
    return this.prisma.block.findMany({
      where: {
        blockerId: userId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        createdAt: true,
        blocked: {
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
      },
    });
  }

  async getBlockStatus(userId: string, username: string) {
    const target = await this.prisma.profile.findFirst({
      where: {
        username: {
          equals: username,
          mode: "insensitive",
        },
      },
      select: {
        userId: true,
      },
    });

    if (!target || target.userId === userId) {
      throw new NotFoundException("User not found");
    }

    const [blockedByMe, blockedMe] = await Promise.all([
      this.prisma.block.findUnique({
        where: {
          blockerId_blockedId: {
            blockerId: userId,
            blockedId: target.userId,
          },
        },
        select: { id: true },
      }),
      this.prisma.block.findUnique({
        where: {
          blockerId_blockedId: {
            blockerId: target.userId,
            blockedId: userId,
          },
        },
        select: { id: true },
      }),
    ]);

    return {
      blockedByMe: Boolean(blockedByMe),
    //   blockedMe: Boolean(blockedMe),
      isBlocked: Boolean(blockedByMe || blockedMe),
    };
  }
}