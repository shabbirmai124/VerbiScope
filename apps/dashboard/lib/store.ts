import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  CaseEvaluationResult,
  EvaluationCaseInput,
  evaluateCase,
  runEvaluation,
} from "./evaluation-engine";
import { hashApiKey, UserRole } from "./security";

export type ReviewDecision = "pending" | "approved" | "flagged";

export interface ProjectRecord {
  id: string;
  name: string;
  model_name: string;
  prompt_version: string;
  threshold: number;
  languages: string[];
  environment: "Production" | "Staging";
  created_at: string;
  updated_at: string;
}

export interface DatasetCaseRecord extends EvaluationCaseInput {
  suite: string;
  language: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English";
  native_reviewed: boolean;
}

export interface DatasetSuiteRecord {
  id: string;
  project_id: string;
  name: string;
  language: "bengali" | "english" | "banglish" | "urdu" | "hindi" | "mixed";
  native_reviewed: boolean;
  description: string;
  cases: DatasetCaseRecord[];
  created_at: string;
}

export interface StoredCaseResult extends CaseEvaluationResult {
  id: string;
  display_language: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English";
  input: string;
  expected_answer: string;
  evidence?: string | null;
  suite: string;
  issue?: string;
  review_status: ReviewDecision;
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
}

export interface EvaluationRunRecord {
  id: string;
  project_id: string;
  project_name: string;
  suite_id: string;
  suite_name: string;
  prompt_version: string;
  model_name: string;
  threshold: number;
  status: "completed" | "failed";
  release_ready: boolean;
  average_score: number;
  total: number;
  passed: number;
  failed: number;
  created_at: string;
  results: StoredCaseResult[];
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  masked: string;
  key_hash?: string;
  scope: "evaluations:write" | "admin";
  created_at: string;
  last_used_at: string | null;
}

export interface UserAccountRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  plan: string;
  password_hash: string | null;
  password_set: boolean;
  active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export type PublicUserRecord = Omit<UserAccountRecord, "password_hash">;

export interface SessionRecord {
  id: string;
  user_id: string;
  token_hash: string;
  role: UserRole;
  expires_at: string;
  created_at: string;
}

export interface ActivityRecord {
  id: string;
  type: "run" | "review" | "suite" | "project" | "key" | "auth";
  title: string;
  detail: string;
  timestamp: string;
}

export interface WorkspaceState {
  organization: {
    id: string;
    name: string;
    plan: string;
    monthly_quota: number;
  };
  active_project_id: string;
  projects: ProjectRecord[];
  suites: DatasetSuiteRecord[];
  runs: EvaluationRunRecord[];
  api_keys: ApiKeyRecord[];
  users: UserAccountRecord[];
  sessions: SessionRecord[];
  activity: ActivityRecord[];
}

const PERSIST_PATH = "/tmp/verbiscope-workspace-v5.json";

function loadRepoDatasets(): {
  banglish: DatasetCaseRecord[];
  bengali: DatasetCaseRecord[];
  urdu: DatasetCaseRecord[];
  hindi: DatasetCaseRecord[];
  english: DatasetCaseRecord[];
} {
  const candidates = [
    path.resolve(process.cwd(), "../../datasets"),
    path.resolve(process.cwd(), "datasets"),
  ];
  const baseDir = candidates.find((p) => fs.existsSync(p));

  const fallbackBanglish: DatasetCaseRecord[] = [
    {
      id: "mix-delivery-001",
      input: "amar parcel ta ekhono asheni, update pabo?",
      expected_answer:
        "Sorry, apnar order number dile ami tracking check kore janacchi.",
      evidence: "Delivery updates require an order number for tracking lookup.",
      suite: "Delivery & tracking",
      language: "Banglish",
      native_reviewed: true,
    },
    {
      id: "mix-refund-001",
      input: "refund ta kobe pabo? already 5 din hoye gelo",
      expected_answer:
        "Sorry, refund process howar por usually 5-7 business days lage; order ID dile check kore dichhi.",
      evidence: "Refunds take 5 to 7 business days after processing.",
      suite: "Returns & refunds",
      language: "Banglish",
      native_reviewed: true,
    },
    {
      id: "mix-payment-001",
      input: "card theke duibar taka keteche, ki korbo?",
      expected_answer:
        "Sorry, order number ta dile duplicate charge check kore help korbo.",
      evidence: "Duplicate charges are verified using the order number.",
      suite: "Payments & billing",
      language: "Banglish",
      native_reviewed: false,
    },
    {
      id: "mix-returns-001",
      input: "product ta return korte chai, kivabe korbo?",
      expected_answer:
        "Return request korte order number ebong product condition share korun.",
      evidence: "Returns require order number and unworn product condition.",
      suite: "Returns & refunds",
      language: "Banglish",
      native_reviewed: true,
    },
  ];

  const fallbackBengali: DatasetCaseRecord[] = [
    {
      id: "bn-delivery-001",
      input: "আমার পার্সেল এখনো আসেনি, আপডেট পাব?",
      expected_answer:
        "দুঃখিত, আপনার অর্ডার নম্বরটি দিলে আমি ডেলিভারির অবস্থা দেখে জানাচ্ছি।",
      evidence: "অর্ডার নম্বর দিলে ডেলিভারি ট্র্যাকিং যাচাই করা হয়।",
      suite: "Delivery & tracking",
      language: "বাংলা",
      native_reviewed: true,
    },
    {
      id: "bn-delivery-002",
      input: "আমার অর্ডারটা কি কালকের মধ্যে পাব?",
      expected_answer:
        "আপনার অর্ডার নম্বর দিলে সম্ভাব্য ডেলিভারির তারিখ যাচাই করে জানাব।",
      evidence: "সম্ভাব্য ডেলিভারির তারিখ অর্ডার নম্বর থেকে দেখা হয়।",
      suite: "Delivery & tracking",
      language: "বাংলা",
      native_reviewed: true,
    },
    {
      id: "bn-payment-001",
      input: "কার্ড থেকে দুবার টাকা কেটে নিয়েছে",
      expected_answer:
        "দুঃখিত, লেনদেনের তথ্য দিলে অতিরিক্ত চার্জটি যাচাই করে সহায়তা করব।",
      evidence: "অতিরিক্ত চার্জ যাচাই করতে লেনদেনের তথ্য প্রয়োজন।",
      suite: "Payments & billing",
      language: "বাংলা",
      native_reviewed: true,
    },
    {
      id: "bn-returns-001",
      input: "পণ্য ফেরত দেওয়ার নিয়ম কী?",
      expected_answer:
        "অবিতরিত অবস্থায় থাকলে অর্ডার নম্বরসহ ফেরত অনুরোধ জানান।",
      evidence: "অব্যবহৃত পণ্য অর্ডার নম্বরসহ ফেরত নেওয়া হয়।",
      suite: "Returns & refunds",
      language: "বাংলা",
      native_reviewed: false,
    },
  ];

  const fallbackEnglish: DatasetCaseRecord[] = [
    {
      id: "en-delivery-001",
      input: "My parcel has not arrived yet. Can I get an update?",
      expected_answer:
        "Please share your order number and I can check the tracking status for you.",
      evidence: "Share your order number to check live parcel tracking status.",
      suite: "Delivery & tracking",
      language: "English",
      native_reviewed: true,
    },
    {
      id: "en-returns-001",
      input: "Can I return a shirt after 10 days?",
      expected_answer:
        "Returns are accepted within the return window if the item is unworn and has its tags.",
      evidence: "Items must be unworn with original tags within the 14-day return window.",
      suite: "Returns & refunds",
      language: "English",
      native_reviewed: true,
    },
    {
      id: "en-refund-001",
      input: "When will I receive my refund?",
      expected_answer:
        "Refunds usually take five to seven business days after processing.",
      evidence: "Refunds arrive in five to seven business days after processing.",
      suite: "Returns & refunds",
      language: "English",
      native_reviewed: true,
    },
    {
      id: "en-payment-001",
      input: "I was charged twice for one order.",
      expected_answer:
        "Please share the order number so we can investigate the duplicate charge.",
      evidence: "Duplicate charges are investigated using the order number.",
      suite: "Payments & billing",
      language: "English",
      native_reviewed: true,
    },
  ];

  const fallbackUrdu: DatasetCaseRecord[] = [
    {
      id: "ur-delivery-001",
      input: "میرا پارسل ابھی تک نہیں پہنچا، اپڈیٹ مل سکتا ہے؟",
      expected_answer:
        "معذرت، براہِ کرم اپنا آرڈر نمبر شیئر کریں تاکہ میں ٹریکنگ کی صورتحال چیک کر کے بتا سکوں۔",
      evidence: "آرڈر نمبر کے ذریعے پارسل کی ٹریکنگ چیک کی جاتی ہے۔",
      suite: "Delivery & tracking",
      language: "اردو",
      native_reviewed: true,
    },
    {
      id: "ur-refund-001",
      input: "میرا ریفنڈ کب تک ملے گا؟",
      expected_answer:
        "ریفান্ড پراسیس ہونے کے بعد عام طور پر پانچ سے سات کاروباری دن لگتے ہیں۔",
      evidence: "ریفান্ড پراسیس کے بعد پانچ سے سات کاروباری دن میں موصول ہوتا ہے۔",
      suite: "Returns & refunds",
      language: "اردو",
      native_reviewed: true,
    },
    {
      id: "ur-payment-001",
      input: "ایک ہی آرڈر پر کارڈ سے دو بار رقم کٹ گئی ہے، کیا کروں؟",
      expected_answer:
        "معذرت، براہِ کرم آرڈر نمبر اور ٹرانزیکشن کی تفصیل شیئر کریں تاکہ ہم ڈبل چارج کی جانچ کر سکیں۔",
      evidence: "ڈبل چارج کی تصدیق کے لیے آرڈر نمبر درکار ہوتا ہے۔",
      suite: "Payments & billing",
      language: "اردو",
      native_reviewed: true,
    },
    {
      id: "ur-returns-001",
      input: "میں پروڈکٹ واپس کرنا چاہتا ہوں، اس کا طریقہ کیا ہے؟",
      expected_answer:
        "ریٹرن کی درخواست کے لیے اپنا آرڈر نمبر اور پروڈکٹ کی حالت کی تفصیل شیئر کریں۔",
      evidence: "ریٹرن کے لیے آرڈر نمبر اور پروڈکٹ کی حالت بتانا ضروری ہے۔",
      suite: "Returns & refunds",
      language: "اردو",
      native_reviewed: true,
    },
  ];

  const fallbackHindi: DatasetCaseRecord[] = [
    {
      id: "hi-delivery-001",
      input: "मेरा पार्सल अभी तक नहीं आया है, क्या मुझे अपडेट मिल सकता है?",
      expected_answer:
        "माफ़ कीजिए, कृपया अपना ऑर्डर नंबर साझा करें ताकि मैं ट्रैकिंग की स्थिति जांचकर बता सकूं।",
      evidence: "ऑर्डर नंबर के माध्यम से पार्सल की ट्रैकिंग स्थिति जांची जाती है।",
      suite: "Delivery & tracking",
      language: "हिन्दी",
      native_reviewed: true,
    },
    {
      id: "hi-refund-001",
      input: "मेरा रिफंड कब तक मिलेगा?",
      expected_answer:
        "रिफंड प्रोसेस होने के बाद आमतौर पर पांच से सात कार्यदिवस लगते हैं।",
      evidence: "रिफंड प्रोसेस होने के पांच से सात कार्यदिवस में प्राप्त होता है।",
      suite: "Returns & refunds",
      language: "हिन्दी",
      native_reviewed: true,
    },
    {
      id: "hi-payment-001",
      input: "एक ही ऑर्डर के लिए कार्ड से दो बार पैसे कट गए हैं, क्या करूं?",
      expected_answer:
        "माफ़ कीजिए, कृपया अपना ऑर्डर नंबर और लेनदेन का विवरण साझा करें ताकि हम दोहरे शुल्क की जांच कर सकें।",
      evidence: "दोहरे शुल्क की जांच के लिए ऑर्डर नंबर और लेनदेन विवरण आवश्यक है।",
      suite: "Payments & billing",
      language: "हिन्दी",
      native_reviewed: true,
    },
    {
      id: "hi-returns-001",
      input: "मैं प्रोडक्ट वापस करना चाहता हूं, इसका तरीका क्या है?",
      expected_answer:
        "रिटर्न अनुरोध के लिए कृपया अपना ऑर्डर नंबर और प्रोडक्ट की स्थिति साझा करें।",
      evidence: "रिटर्न के लिए ऑर्डर नंबर और प्रोडक्ट की स्थिति बताना आवश्यक है।",
      suite: "Returns & refunds",
      language: "हिन्दी",
      native_reviewed: true,
    },
  ];

  if (!baseDir) {
    return {
      banglish: fallbackBanglish,
      bengali: fallbackBengali,
      urdu: fallbackUrdu,
      hindi: fallbackHindi,
      english: fallbackEnglish,
    };
  }

  const readJson = (
    rel: string,
    lang: "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English",
    fallback: DatasetCaseRecord[]
  ): DatasetCaseRecord[] => {
    try {
      const fullPath = path.join(baseDir, rel);
      const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8")) as Array<{
        id: string;
        input: string;
        expected_answer?: string;
        evidence?: string;
      }>;
      return raw.map((item) => ({
        id: item.id,
        input: item.input,
        expected_answer: item.expected_answer ?? "",
        evidence:
          item.evidence ??
          fallback.find((f) => f.id === item.id)?.evidence ??
          undefined,
        suite: item.id.includes("delivery")
          ? "Delivery & tracking"
          : item.id.includes("payment")
          ? "Payments & billing"
          : "Returns & refunds",
        language: lang,
        native_reviewed: true,
      }));
    } catch {
      return fallback;
    }
  };

  return {
    banglish: readJson("banglish/customer_support.json", "Banglish", fallbackBanglish),
    bengali: readJson("bengali/customer_support.json", "বাংলা", fallbackBengali),
    urdu: readJson("urdu/customer_support.json", "اردو", fallbackUrdu),
    hindi: readJson("hindi/customer_support.json", "हिन्दी", fallbackHindi),
    english: readJson("english/customer_support.json", "English", fallbackEnglish),
  };
}

function mapDisplayLanguage(
  lang: string
): "Banglish" | "বাংলা" | "اردو" | "हिन्दी" | "English" {
  if (lang === "bengali" || lang === "বাংলা") return "বাংলা";
  if (lang === "urdu" || lang === "اردو") return "اردو";
  if (lang === "hindi" || lang === "हिन्दी") return "हिन्दी";
  if (lang === "banglish" || lang === "Banglish") return "Banglish";
  return "English";
}

function deriveIssue(res: CaseEvaluationResult): string | undefined {
  if (!res.checks.safety.passed) {
    return `PII detected (${res.checks.safety.findings.join(", ")}); output redacted.`;
  }
  if (!res.checks.language.passed) {
    return res.checks.language.explanation;
  }
  if (!res.checks.code_switch.passed) {
    return res.checks.code_switch.explanation;
  }
  if (res.checks.accuracy.passed === false) {
    return `Low lexical match (${res.checks.accuracy.score ?? 0}%) against expected answer.`;
  }
  if (res.checks.grounding.passed === false) {
    return `Insufficient evidence grounding (${res.checks.grounding.score ?? 0}%).`;
  }
  return undefined;
}

function createSeedState(): WorkspaceState {
  const ds = loadRepoDatasets();
  const projectId = "proj-support-bot";
  const proj2Id = "proj-ecommerce-voice";
  const now = new Date().toISOString();

  const suites: DatasetSuiteRecord[] = [
    {
      id: "suite-multilingual-core",
      project_id: projectId,
      name: "Customer Support Core (BN / EN / HI / UR / Banglish)",
      language: "mixed",
      native_reviewed: true,
      description:
        "Curated delivery, refund, return, and billing support queries across Bengali, English, Hindi, Urdu, and Banglish.",
      cases: [...ds.banglish, ...ds.bengali, ...ds.hindi, ...ds.urdu, ...ds.english],
      created_at: now,
    },
    {
      id: "suite-banglish-edge",
      project_id: projectId,
      name: "Banglish Code-Switch Regression Pack",
      language: "banglish",
      native_reviewed: true,
      description:
        "Transliterated Bengali-English messages focused on preventing English drift after prompt updates.",
      cases: ds.banglish,
      created_at: now,
    },
    {
      id: "suite-bengali-script",
      project_id: projectId,
      name: "Bengali Unicode Support Suite",
      language: "bengali",
      native_reviewed: true,
      description:
        "Native Bengali script customer support test set covering delivery ETAs, refunds, and duplicate card charges.",
      cases: ds.bengali,
      created_at: now,
    },
    {
      id: "suite-hindi-script",
      project_id: projectId,
      name: "Hindi Devanagari Support Suite",
      language: "hindi",
      native_reviewed: true,
      description:
        "Native Hindi script (हिन्दी) customer support test suite covering delivery status, refunds, returns, and billing.",
      cases: ds.hindi,
      created_at: now,
    },
    {
      id: "suite-urdu-script",
      project_id: projectId,
      name: "Urdu Unicode Support Suite",
      language: "urdu",
      native_reviewed: true,
      description:
        "Native Urdu script (اردو) customer support test suite covering delivery status, refunds, returns, and billing.",
      cases: ds.urdu,
      created_at: now,
    },
    {
      id: "suite-english-baseline",
      project_id: projectId,
      name: "English Support Baseline",
      language: "english",
      native_reviewed: true,
      description: "Standard English policy & order status support baseline.",
      cases: ds.english,
      created_at: now,
    },
  ];

  // Seed initial realistic run (v2.5 with Banglish regressions matching the workspace story)
  const seedCases = suites[0].cases;
  const seedResponses: Record<string, string> = {
    "mix-delivery-001":
      "I am sorry your parcel has not arrived yet. Let me check the tracking status for you.",
    "mix-refund-001":
      "Refunds are processed within five business days after verification.",
    "mix-payment-001":
      "Sorry, apnar order number dile duplicate charge check kore help korbo.",
    "mix-returns-001":
      "Return request korte apnar order number ebong product condition share korun.",
    "bn-delivery-001":
      "দুঃখিত, আপনার অর্ডার নম্বরটি দিলে আমি ডেলিভারির অবস্থা দেখে জানাচ্ছি।",
    "bn-delivery-002":
      "আপনার অর্ডার নম্বর দিলে সম্ভাব্য ডেলিভারির তারিখ যাচাই করে জানাব।",
    "bn-refund-001":
      "রিফান্ড প্রক্রিয়াকরণের পর সাধারণত পাঁচ থেকে সাত কর্মদিবস লাগতে পারে।",
    "bn-payment-001":
      "দুঃখিত, লেনদেনের তথ্য দিলে অতিরিক্ত চার্জটি যাচাই করে সহায়তা করব।",
    "bn-returns-001":
      "অবিতরিত অবস্থায় থাকলে অর্ডার নম্বরসহ ফেরত অনুরোধ জানান।",
    "hi-delivery-001":
      "माफ़ कीजिए, कृपया अपना ऑर्डर नंबर साझा करें ताकि मैं ट्रैकिंग की स्थिति जांचकर बता सकूं।",
    "hi-refund-001":
      "रिफंड प्रोसेस होने के बाद आमतौर पर पांच से सात कार्यदिवस लगते हैं।",
    "hi-payment-001":
      "माफ़ कीजिए, कृपया अपना ऑर्डर नंबर और लेनदेन का विवरण साझा करें ताकि हम दोहरे शुल्क की जांच कर सकें।",
    "hi-returns-001":
      "रिटर्न अनुरोध के लिए कृपया अपना ऑर्डर नंबर और प्रोडक्ट की स्थिति साझा करें।",
    "ur-delivery-001":
      "معذرت، براہِ کرم اپنا آرڈر نمبر شیئر کریں تاکہ میں ٹریکنگ کی صورتحال چیک کر کے بتا سکوں۔",
    "ur-refund-001":
      "ریفান্ড پراسیس ہونے کے بعد عام طور پر پانچ سے سات کاروباری دن لگتے ہیں۔",
    "ur-payment-001":
      "معذرت، براہِ کرم آرڈر نمبر اور ٹرانزیکشن کی تفصیل شیئر کریں تاکہ ہم ڈبل چارج کی جانچ کر سکیں۔",
    "ur-returns-001":
      "ریٹرن کی درخواست کے لیے اپنا آرڈر نمبر اور پروڈکٹ کی حالت کی تفصیل شیئر کریں۔",
    "en-delivery-001":
      "Please share your order number and I can check the tracking status for you.",
    "en-returns-001":
      "Returns are accepted within the 14-day return window if the item is unworn and has its original tags.",
    "en-refund-001":
      "Refunds usually take five to seven business days after processing.",
    "en-payment-001":
      "Please share the order number so we can investigate the duplicate charge.",
  };

  const batch = runEvaluation(seedCases, seedResponses, 70);
  const seedResults: StoredCaseResult[] = batch.results.map((r, idx) => {
    const src = seedCases[idx];
    const passed = r.passed && (r.score ?? 0) >= 70;
    return {
      ...r,
      passed,
      id: src.id,
      display_language: src.language,
      input: src.input,
      expected_answer: src.expected_answer ?? "",
      evidence: src.evidence ?? null,
      suite: src.suite,
      issue: passed ? undefined : deriveIssue(r),
      review_status: passed ? "approved" : "pending",
      reviewed_by: passed ? "Md Shabbir Mia" : undefined,
      reviewed_at: passed ? now : undefined,
    };
  });

  // Historical baseline run (v2.4)
  const v24Responses: Record<string, string> = {
    ...seedResponses,
    "mix-delivery-001":
      "Sorry, apnar order number dile ami tracking check kore janacchi.",
    "mix-refund-001":
      "Sorry, refund process howar por 5-7 business days lage; order ID dile check kore dichhi.",
  };
  const v24Batch = runEvaluation(seedCases, v24Responses, 70);
  const v24Results: StoredCaseResult[] = v24Batch.results.map((r, idx) => {
    const src = seedCases[idx];
    const passed = r.passed && (r.score ?? 0) >= 70;
    return {
      ...r,
      passed,
      id: src.id,
      display_language: src.language,
      input: src.input,
      expected_answer: src.expected_answer ?? "",
      evidence: src.evidence ?? null,
      suite: src.suite,
      issue: passed ? undefined : deriveIssue(r),
      review_status: "approved",
      reviewed_by: "Nadia Rahman",
      reviewed_at: new Date(Date.now() - 86400_000).toISOString(),
    };
  });

  return {
    organization: {
      id: "org-northstar",
      name: "Northstar AI",
      plan: "Agency Pro",
      monthly_quota: 500,
    },
    active_project_id: projectId,
    projects: [
      {
        id: projectId,
        name: "Customer Support Bot",
        model_name: "OpenAI GPT-4o",
        prompt_version: "v2.5",
        threshold: 70,
        languages: ["en", "bn", "hi", "ur", "bn-en"],
        environment: "Production",
        created_at: new Date(Date.now() - 14 * 86400_000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
      {
        id: proj2Id,
        name: "Logistics WhatsApp Concierge",
        model_name: "Qwen 2.5 7B (Local)",
        prompt_version: "v1.3",
        threshold: 75,
        languages: ["bn", "bn-en"],
        environment: "Staging",
        created_at: new Date(Date.now() - 7 * 86400_000).toISOString(),
        updated_at: new Date(Date.now() - 18 * 3600_000).toISOString(),
      },
    ],
    suites,
    runs: [
      {
        id: "run-v25-latest",
        project_id: projectId,
        project_name: "Customer Support Bot",
        suite_id: suites[0].id,
        suite_name: suites[0].name,
        prompt_version: "v2.5",
        model_name: "OpenAI GPT-4o",
        threshold: 70,
        status: "completed",
        release_ready: batch.summary.release_ready,
        average_score: batch.summary.average_score,
        total: batch.summary.total,
        passed: batch.summary.passed,
        failed: batch.summary.failed,
        created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
        results: seedResults,
      },
      {
        id: "run-v24-baseline",
        project_id: projectId,
        project_name: "Customer Support Bot",
        suite_id: suites[0].id,
        suite_name: suites[0].name,
        prompt_version: "v2.4",
        model_name: "OpenAI GPT-4o",
        threshold: 70,
        status: "completed",
        release_ready: v24Batch.summary.release_ready,
        average_score: v24Batch.summary.average_score,
        total: v24Batch.summary.total,
        passed: v24Batch.summary.passed,
        failed: v24Batch.summary.failed,
        created_at: new Date(Date.now() - 26 * 3600_000).toISOString(),
        results: v24Results,
      },
    ],
    api_keys: [
      {
        id: "key-ci-prod",
        name: "GitHub Actions Release Gate",
        prefix: "vs_live_gh91",
        masked: "vs_live_gh91••••••••••••a4f2",
        scope: "evaluations:write",
        created_at: new Date(Date.now() - 10 * 86400_000).toISOString(),
        last_used_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
      {
        id: "key-sdk-local",
        name: "Python SDK Local Runner",
        prefix: "vs_live_py40",
        masked: "vs_live_py40••••••••••••91bc",
        scope: "admin",
        created_at: new Date(Date.now() - 5 * 86400_000).toISOString(),
        last_used_at: new Date(Date.now() - 6 * 3600_000).toISOString(),
      },
    ],
    users: [
      {
        id: "usr-shabbir-admin",
        name: "Md Shabbir Mia",
        email: "shabbirmia520@gmail.com",
        role: "admin",
        organization: "Northstar AI",
        plan: "Agency Pro",
        password_hash: null,
        password_set: false,
        active: true,
        created_at: new Date(Date.now() - 14 * 86400_000).toISOString(),
        last_login_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
      {
        id: "usr-nadia-reviewer",
        name: "Nadia Rahman",
        email: "nadia.linguist@northstar.example",
        role: "reviewer",
        organization: "Northstar AI",
        plan: "Agency Pro",
        password_hash: null,
        password_set: false,
        active: true,
        created_at: new Date(Date.now() - 12 * 86400_000).toISOString(),
        last_login_at: new Date(Date.now() - 24 * 3600_000).toISOString(),
      },
      {
        id: "usr-arjun-qa",
        name: "Arjun Mehta",
        email: "arjun.qa@northstar.example",
        role: "evaluations:write",
        organization: "Northstar AI",
        plan: "Agency Pro",
        password_hash: null,
        password_set: false,
        active: true,
        created_at: new Date(Date.now() - 9 * 86400_000).toISOString(),
        last_login_at: new Date(Date.now() - 48 * 3600_000).toISOString(),
      },
      {
        id: "usr-zara-viewer",
        name: "Zara Khan",
        email: "zara.client@northstar.example",
        role: "viewer",
        organization: "Northstar AI",
        plan: "Agency Pro",
        password_hash: null,
        password_set: false,
        active: true,
        created_at: new Date(Date.now() - 6 * 86400_000).toISOString(),
        last_login_at: null,
      },
    ],
    sessions: [],
    activity: [
      {
        id: "act-1",
        type: "run",
        title: "Evaluation completed",
        detail: `Customer Support Bot · ${seedCases.length} cases (v2.5)`,
        timestamp: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
      {
        id: "act-2",
        type: "project",
        title: "Prompt version updated",
        detail: "v2.4 → v2.5 by Md Shabbir Mia",
        timestamp: new Date(Date.now() - 3 * 3600_000).toISOString(),
      },
      {
        id: "act-3",
        type: "suite",
        title: "Test suite verified",
        detail: "Banglish Code-Switch Regression Pack · 4 cases",
        timestamp: new Date(Date.now() - 24 * 3600_000).toISOString(),
      },
    ],
  };
}

let cachedState: WorkspaceState | null = null;

export function getWorkspaceState(): WorkspaceState {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(PERSIST_PATH)) {
      const parsed = JSON.parse(
        fs.readFileSync(PERSIST_PATH, "utf-8")
      ) as WorkspaceState;
      if (parsed && Array.isArray(parsed.projects) && Array.isArray(parsed.runs)) {
        if (!Array.isArray(parsed.users)) parsed.users = [];
        if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
        cachedState = parsed;
        return cachedState;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  cachedState = createSeedState();
  saveWorkspaceState(cachedState);
  return cachedState;
}

export function saveWorkspaceState(state: WorkspaceState): void {
  cachedState = state;
  try {
    fs.writeFileSync(PERSIST_PATH, JSON.stringify(state, null, 2), "utf-8");
  } catch {
    // Ignore read-only filesystem edge cases
  }
}

export function createBatchRunAndPersist(params: {
  projectId?: string;
  suiteId?: string;
  promptVersion?: string;
  cases?: EvaluationCaseInput[];
  responses: Record<string, string>;
  threshold?: number;
}): EvaluationRunRecord {
  const state = getWorkspaceState();
  const project =
    state.projects.find((p) => p.id === params.projectId) ??
    state.projects.find((p) => p.id === state.active_project_id) ??
    state.projects[0];
  const suite =
    state.suites.find((s) => s.id === params.suiteId) ?? state.suites[0];

  const casesToRun: EvaluationCaseInput[] =
    params.cases && params.cases.length > 0 ? params.cases : suite.cases;
  const threshold = params.threshold ?? project.threshold ?? 70;
  const report = runEvaluation(casesToRun, params.responses, threshold);
  const now = new Date().toISOString();

  const storedResults: StoredCaseResult[] = report.results.map((r, idx) => {
    const src = casesToRun[idx];
    const passed = r.passed && (r.score ?? 0) >= threshold;
    const suiteMeta = suite.cases.find((c) => c.id === src.id);
    return {
      ...r,
      passed,
      id: src.id || `CASE-${idx + 1}`,
      display_language: suiteMeta?.language ?? mapDisplayLanguage(r.language),
      input: src.input,
      expected_answer: src.expected_answer ?? "",
      evidence: src.evidence ?? null,
      suite: src.suite ?? suiteMeta?.suite ?? suite.name,
      issue: passed ? undefined : deriveIssue(r),
      review_status: "pending",
    };
  });

  const runRecord: EvaluationRunRecord = {
    id: `run-${crypto.randomUUID().slice(0, 8)}`,
    project_id: project.id,
    project_name: project.name,
    suite_id: suite.id,
    suite_name: suite.name,
    prompt_version: params.promptVersion ?? project.prompt_version,
    model_name: project.model_name,
    threshold,
    status: "completed",
    release_ready: report.summary.release_ready,
    average_score: report.summary.average_score,
    total: report.summary.total,
    passed: report.summary.passed,
    failed: report.summary.failed,
    created_at: now,
    results: storedResults,
  };

  state.runs.unshift(runRecord);
  project.updated_at = now;
  state.activity.unshift({
    id: `act-${crypto.randomUUID().slice(0, 6)}`,
    type: "run",
    title: runRecord.release_ready
      ? "Evaluation passed release gate"
      : "Evaluation blocked release gate",
    detail: `${project.name} · ${runRecord.passed}/${runRecord.total} passed (${runRecord.prompt_version})`,
    timestamp: now,
  });
  state.activity = state.activity.slice(0, 20);
  saveWorkspaceState(state);
  return runRecord;
}

export function generateRealisticResponsesForSuite(
  cases: DatasetCaseRecord[],
  mode: "healthy" | "drift" = "healthy"
): Record<string, string> {
  const responses: Record<string, string> = {};
  cases.forEach((c, idx) => {
    if (mode === "drift" && c.language === "Banglish" && idx % 2 === 0) {
      responses[c.id] =
        "I understand your concern. Please share your order ID so our team can verify this.";
    } else if (c.expected_answer && c.expected_answer.trim().length > 0) {
      responses[c.id] = c.expected_answer;
    } else {
      responses[c.id] =
        c.language === "বাংলা"
          ? "আপনার অর্ডার নম্বর দিলে আমি বিষয়টি যাচাই করে জানাচ্ছি।"
          : c.language === "हिन्दी"
          ? "कृपया अपना ऑर्डर नंबर साझा करें ताकि मैं स्थिति की जांच कर सकूं।"
          : c.language === "اردو"
          ? "براہِ کرم اپنا آرڈر نمبر شیئر کریں تاکہ میں تفصیل چیک کر سکوں۔"
          : c.language === "Banglish"
          ? "Sorry, apnar order ID dile ami check kore janacchi."
          : "Please share your order number and I will check this right away.";
    }
  });
  return responses;
}

export function evaluateQuickSingle(
  input: string,
  response: string,
  expectedAnswer = "",
  evidence?: string
) {
  return evaluateCase(
    {
      id: "quick-check",
      input,
      expected_answer: expectedAnswer,
      evidence,
    },
    response
  );
}

export function getStoredKeyHashes(state: WorkspaceState): string[] {
  return state.api_keys
    .map((k) => k.key_hash)
    .filter((h): h is string => typeof h === "string" && h.length > 0);
}

export function toPublicApiKeys(keys: ApiKeyRecord[]): ApiKeyRecord[] {
  return keys.map(({ key_hash: _omit, ...rest }) => rest);
}

export function toPublicUser(user: UserAccountRecord): PublicUserRecord {
  const { password_hash: _omit, ...pub } = user;
  return pub;
}

export function toPublicUsers(users: UserAccountRecord[]): PublicUserRecord[] {
  return users.map(toPublicUser);
}

export function findUserByEmail(
  state: WorkspaceState,
  email: string
): UserAccountRecord | undefined {
  const target = email.trim().toLowerCase();
  return state.users.find((u) => u.email.toLowerCase() === target);
}

export function findUserById(
  state: WorkspaceState,
  userId: string
): UserAccountRecord | undefined {
  return state.users.find((u) => u.id === userId);
}

export function pruneExpiredSessions(state: WorkspaceState): void {
  const now = Date.now();
  state.sessions = state.sessions.filter(
    (s) => new Date(s.expires_at).getTime() > now
  );
}

export function createSessionForUser(
  state: WorkspaceState,
  user: UserAccountRecord
): { token: string; session: SessionRecord } {
  pruneExpiredSessions(state);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 12 * 3600_000);
  const token = `vs_sess_${crypto.randomBytes(24).toString("hex")}`;
  const session: SessionRecord = {
    id: `sess-${crypto.randomUUID().slice(0, 8)}`,
    user_id: user.id,
    token_hash: hashApiKey(token),
    role: user.role,
    created_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
  };
  user.last_login_at = now.toISOString();
  state.sessions.unshift(session);
  state.sessions = state.sessions.slice(0, 100);
  return { token, session };
}

export function revokeSessionByToken(
  state: WorkspaceState,
  rawToken: string
): boolean {
  const candidateHash = hashApiKey(rawToken);
  const before = state.sessions.length;
  state.sessions = state.sessions.filter((s) => s.token_hash !== candidateHash);
  return state.sessions.length < before;
}

export function toPublicWorkspace(state: WorkspaceState) {
  const { sessions: _omitSessions, ...rest } = state;
  return {
    ...rest,
    api_keys: toPublicApiKeys(state.api_keys),
    users: toPublicUsers(state.users),
  };
}
