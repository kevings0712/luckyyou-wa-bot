const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const MAKE_WEBHOOK_URL = process.env.MAKE_WEBHOOK_URL;

// ✅ Health check (para despertar Render)
app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, ts: Date.now() });
});

// ✅ Verificación de Meta
app.get("/webhook", (req, res) => {
  console.log("📩 GET /webhook query:", req.query);

  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✅ Webhook verified by Meta");
    return res.status(200).send(challenge);
  }

  console.log("❌ Webhook verification failed");
  return res.sendStatus(403);
});

// ✅ Mensajes entrantes
app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];
    if (!message) return;

    const from = message.from;
    const text = message.text?.body || "";

    let reply = "Gracias por escribirnos 😊 En breve te atendemos.";

    console.log("📌 MAKE_WEBHOOK_URL:", MAKE_WEBHOOK_URL ? "SET" : "MISSING");
    console.log("📩 Mensaje recibido:", { from, text });

    if (MAKE_WEBHOOK_URL) {
      const makeResp = await axios.post(MAKE_WEBHOOK_URL, { from, text });

      console.log("📦 Respuesta de Make:", makeResp.data);

      if (makeResp.data?.reply) {
        reply = makeResp.data.reply;
      } else {
        console.log("⚠️ Make respondió sin 'reply'");
      }
    }


    await axios.post(
      `https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: from,
        text: { body: reply }
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
  } catch (err) {
    console.error("Error:", err.response?.data || err.message);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("🚀 Server running on port", PORT));
