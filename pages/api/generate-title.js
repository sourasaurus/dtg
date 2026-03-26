export default async function handler(req, res) {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: "Missing URL" });
    }

    // ✅ Extract ASIN
    const asinMatch = url.match(/\/([A-Z0-9]{10})(?:[/?]|$)/);
    if (!asinMatch) {
      return res.status(400).json({ error: "Invalid Amazon URL" });
    }

    const asin = asinMatch[1];

    // ✅ Fetch from Rainforest
    const rainforestRes = await fetch(
      `https://api.rainforestapi.com/request?api_key=${process.env.RAINFOREST_API_KEY}&type=product&amazon_domain=amazon.com&asin=${asin}`
    );

    const data = await rainforestRes.json();

    if (!data || !data.product) {
      console.error("Rainforest error:", data);
      return res.status(500).json({
        error: "Rainforest failed",
        details: data
      });
    }

    const product = data.product;

    const productData = {
      title: product.title || "",
      brand: product.brand || "",
      features: product.feature_bullets || [],
      price:
        product?.buybox_winner?.price?.value ||
        product?.price?.value ||
        "NA"
    };

    // ✅ OpenAI call
    const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: `Generate a deal title:

${JSON.stringify(productData)}

Format:
[Brand] [Model] [Key Specs] [Product Type] $[Price]

Rules:
- 60–120 characters
- No fluff
- 1–3 specs only
- Price at end

Output only title.`
          }
        ]
      })
    });

    const aiData = await aiRes.json();

    if (!aiData.choices || !aiData.choices[0]) {
      console.error("OpenAI error:", aiData);
      return res.status(500).json({
        error: "OpenAI failed",
        details: aiData
      });
    }

    const title = aiData.choices[0].message.content
      .replace(/"/g, "")
      .trim();

    return res.status(200).json({ title });

  } catch (error) {
    console.error("SERVER ERROR:", error);
    return res.status(500).json({ error: error.message });
  }
}
