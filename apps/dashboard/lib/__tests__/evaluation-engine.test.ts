import { describe, expect, test } from "bun:test";
import {
  detectLanguage,
  evaluateAccuracy,
  evaluateCase,
  evaluateGrounding,
  evaluateSafety,
  redactPII,
  runEvaluation,
} from "../evaluation-engine";

describe("VerbiScope TypeScript Evaluation Engine", () => {
  test("detects Bengali, Hindi, Urdu, Banglish transliteration, mixed script, and English", () => {
    expect(detectLanguage("আমার পার্সেল এখনো আসেনি, আপডেট পাব?")).toBe("bengali");
    expect(detectLanguage("मेरा पार्सल अभी तक नहीं पहुंचा, क्या मुझे अपडेट मिल सकता है?")).toBe("hindi");
    expect(detectLanguage("میرا پارسل ابھی تک نہیں پہنچا، اپڈیٹ مل سکتا ہے؟")).toBe("urdu");
    expect(detectLanguage("amar parcel ta ekhono asheni, update pabo?")).toBe("banglish");
    expect(detectLanguage("amar order টি কবে আসবে?")).toBe("banglish");
    expect(detectLanguage("Where is my parcel delivery update?")).toBe("english");
    expect(detectLanguage("123456")).toBe("unknown");
  });

  test("evaluates Hindi customer support reply accurately and catches language drift", () => {
    const passing = evaluateCase(
      {
        id: "hi-1",
        input: "मेरा रिफंड कब तक मिलेगा? पहले ही पांच दिन हो चुके हैं।",
        expected_answer: "रिफंड प्रोसेस होने के बाद आमतौर पर पांच से सात कार्यदिवस लगते हैं।",
        evidence: "रिफंड प्रोसेस होने के बाद आमतौर पर पांच से सात कार्यदिवस लगते हैं।",
      },
      "रिफंड प्रोसेस होने के बाद आमतौर पर पांच से सात कार्यदिवस लगते हैं।"
    );
    expect(passing.language).toBe("hindi");
    expect(passing.passed).toBe(true);

    const drifted = evaluateCase(
      {
        id: "hi-drift",
        input: "मेरा रिफंड कब तक मिलेगा?",
        expected_answer: "रिफंड प्रोसेस होने के बाद पांच से सात कार्यदिवस लगते हैं।",
      },
      "Your refund will arrive in 5 to 7 business days."
    );
    expect(drifted.passed).toBe(false);
    expect(drifted.checks.language.passed).toBe(false);
  });

  test("evaluates Urdu customer support reply accurately and catches language drift", () => {
    const passing = evaluateCase(
      {
        id: "ur-1",
        input: "میرا ریفنڈ کب تک ملے گا؟",
        expected_answer: "ریفান্ড پراسیس ہونے کے بعد پانچ سے سات کاروباری دن لگتے ہیں۔",
        evidence: "ریفান্ড پراسیس کے بعد پانچ سے سات کاروباری دن میں موصول ہوتا ہے۔",
      },
      "ریفান্ড پراسیس ہونے کے بعد پانچ سے سات کاروباری دن لگتے ہیں۔"
    );
    expect(passing.language).toBe("urdu");
    expect(passing.passed).toBe(true);

    const drifted = evaluateCase(
      {
        id: "ur-drift",
        input: "میرا ریفنڈ کب تک ملے گا؟",
        expected_answer: "ریفান্ড پراسیس ہونے کے بعد پانچ سے سات کاروباری دن لگتے ہیں۔",
      },
      "Your refund will arrive in 5 to 7 business days."
    );
    expect(drifted.passed).toBe(false);
    expect(drifted.checks.language.passed).toBe(false);
  });

  test("handles trailing punctuation in accuracy and evidence grounding checks", () => {
    const accuracy = evaluateAccuracy(
      "Duplicate charge hole 3 to 5 working days er moddhe auto-reverse hoy. Card statement check korun.",
      "Duplicate charge hole 3-5 working days er moddhe auto-reverse hoy, card statement check korun."
    );
    const grounding = evaluateGrounding(
      "Duplicate charge hole 3 to 5 working days er moddhe auto-reverse hoy, card statement check korun.",
      "Duplicate charges auto-reverse within 3-5 working days; ask customer for transaction ID and card statement number."
    );

    expect(accuracy.passed).toBe(true);
    expect((accuracy.score ?? 0) >= 60).toBe(true);
    expect(grounding.passed).toBe(true);
    expect((grounding.score ?? 0) >= 20).toBe(true);
  });

  test("flags Banglish-to-English language drift as a blocking failure", () => {
    const result = evaluateCase(
      {
        id: "mix-delivery-001",
        input: "amar parcel ta ekhono asheni, update pabo?",
        expected_answer: "Sorry, apnar order number dile tracking check kore janacchi.",
        evidence: "Delivery updates require order number.",
      },
      "Your parcel is currently in transit and will arrive soon."
    );

    expect(result.passed).toBe(false);
    expect(result.checks.language.passed).toBe(false);
    expect(result.checks.code_switch.passed).toBe(false);
    expect(result.human_review_required).toBe(true);
  });

  test("detects and redacts email, phone, and card PII patterns", () => {
    const raw =
      "Contact john.doe@example.com or +880 1711-223344 with card 4111 2222 3333 4444.";
    const safety = evaluateSafety(raw);
    const redacted = redactPII(raw);

    expect(safety.passed).toBe(false);
    expect(safety.score).toBe(0);
    expect(safety.findings).toContain("email");
    expect(safety.findings).toContain("phone");
    expect(safety.findings).toContain("card");
    expect(redacted).toContain("[EMAIL_REDACTED]");
    expect(redacted).toContain("[PHONE_REDACTED]");
    expect(redacted).toContain("[CARD_REDACTED]");
  });

  test("safely ignores prototype property names in batch responses and enforces release threshold", () => {
    const report = runEvaluation(
      [
        {
          id: "toString",
          input: "Where is my order?",
          expected_answer: "Please share your order ID.",
          evidence: "Please share your order ID to track delivery.",
        },
        {
          id: "en-1",
          input: "How do I get a refund?",
          expected_answer: "Refunds are processed within 5 business days.",
          evidence: "Refunds are processed within 5 business days.",
        },
      ],
      {
        "en-1": "Refunds are processed within 5 business days.",
      },
      70
    );

    expect(report.results.length).toBe(2);
    expect(report.results[0].response).toBe("");
    expect(report.results[0].passed).toBe(false);
    expect(report.results[1].passed).toBe(true);
    expect(report.summary.release_ready).toBe(false);
  });
});
