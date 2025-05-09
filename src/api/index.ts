import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import db from "../modules/db.ts";

const app = express();
const PORT = 3001;

app.use(bodyParser.json());
app.use(cors());

// Routes
app.get("/users", async (req, res) => {
  try {
    const users = await db.user.findMany();
    res.json(users);
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ error: "Failed to fetch users"});
  }
});

app.post("/users", async (req, res) => {
  try {

    const { name, email, password } = req.body;
    const newUser = await db.user.create({
      data: { name, email, password },
    });
    res.status(201).json(newUser);
  } catch (error) {
    console.error("Error creating user:", error);
    res.status(500).json({ error: "Failed to create user" });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
