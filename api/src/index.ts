import { createApp } from "./app.ts";
import { createSharePointDataSource, readSharePointConfig } from "./sharepoint.ts";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const source = process.env.WARRANTY_DATA_SOURCE ?? "mock";
if (source !== "mock" && source !== "sharepoint") {
  throw new Error("WARRANTY_DATA_SOURCE must be mock or sharepoint");
}

const server = source === "sharepoint"
  ? createApp({
    dataSource: createSharePointDataSource(readSharePointConfig(process.env)),
    today: () => new Date().toISOString().slice(0, 10),
  })
  : createApp();

server.listen(port, host, () => console.log(`WarrantyHub API (${source}) listening on ${host}:${port}`));
