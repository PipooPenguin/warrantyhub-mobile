import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 3000);
createApp().listen(port, () => console.log(`WarrantyHub demo API listening on port ${port}`));
