require("dotenv").config();

const app = require("./src/app");
const { connectDb } = require("./src/config/db");

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDb();
    app.listen(PORT, () => {
      console.log(`CPOS backend running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start CPOS backend:", error.message);
    process.exit(1);
  }
}

startServer();
