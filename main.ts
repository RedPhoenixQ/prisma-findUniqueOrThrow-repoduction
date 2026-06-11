import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const client = new PrismaClient({ adapter });

try {
  // Clear previous runs
  await client.chatUser.deleteMany();
  await client.user.deleteMany();
  await client.chat.deleteMany();

  // Dummy data
  const userIds = ["bob", "eve", "alice", "david", "charlie"];
  const chatId = "chat-id";
  await client.user.createMany({ data: userIds.map((id) => ({ id })) });
  await client.chat.create({ data: { id: chatId } });
  await client.chatUser.createMany({
    data: [
      { chatId, userId: userIds[0] },
      { chatId, userId: userIds[1] },
    ],
  });

  // Run many findUniqueOrThrow in the same "tick" with some failing
  const results = await Promise.allSettled(
    userIds.map((userId) =>
      client.chat.findUniqueOrThrow({
        where: {
          id: chatId,
          // Filter by existance of relation (this is what the original application did)
          chatUsers: { some: { userId } },
        },
      }),
    ),
  );

  console.log(results);
  /*
  [
    { status: 'fulfilled', value: { id: 'bob' } },
    { status: 'fulfilled', value: { id: 'eve' } },
    {
      status: 'rejected',
      reason: PrismaClientKnownRequestError:
      Invalid `prisma.chat.findUniqueOrThrow()` invocation:


      An operation failed because it depends on one or more records that were required but not found. No record was found for a query.
          at zr.handleRequestError (.../node_modules/.pnpm/@prisma+client@7.8.0_prisma@7.8.0_@types+react@19.2.17_react-dom@19.2.7_react@19.2.7__react@19.2.7_/node_modules/@prisma/client/runtime/client.js:65:8286)
          at zr.handleAndLogRequestError (../node_modules/.pnpm/@prisma+client@7.8.0_prisma@7.8.0_@types+react@19.2.17_react-dom@19.2.7_react@19.2.7__react@19.2.7_/node_modules/@prisma/client/runtime/client.js:65:7581)
          at zr.request (../node_modules/.pnpm/@prisma+client@7.8.0_prisma@7.8.0_@types+react@19.2.17_react-dom@19.2.7_react@19.2.7__react@19.2.7_/node_modules/@prisma/client/runtime/client.js:65:7288)
          at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
          at async a (.../node_modules/.pnpm/@prisma+client@7.8.0_prisma@7.8.0_@types+react@19.2.17_react-dom@19.2.7_react@19.2.7__react@19.2.7_/node_modules/@prisma/client/runtime/client.js:75:6862)
          at async Promise.allSettled (index 2)
          at async file:///.../main.ts:44:19 {
        code: 'P2025',
        meta: [Object],
        clientVersion: '7.8.0'
      }
    },
    { status: 'fulfilled', value: undefined },
    { status: 'fulfilled', value: undefined }
  ]
  */
} catch (err) {
  console.error("ERROR", err);
} finally {
  await client.$disconnect();
}
