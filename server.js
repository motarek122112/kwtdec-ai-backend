/**
 * December Kuwait — store assistant backend
 * Zero dependencies. Node 18+ (global fetch).
 * POST /api/chat  { messages: [{role, content}] } -> { reply, provider }
 */
const http = require('http');

const PORT = process.env.PORT || 8080;

const BRAND = {
  name: 'ديسمبر الكويت',
  handle: '@kwt.dec',
  services: [
    'فوتوبوث: كشك تصوير بهوية المناسبة، طباعة فورية، إضاءة وبروبس، ومشرف على الكشك في الباقة البريميوم.',
    'تزيين السيارات: شرايط وورود طبيعية على المرايا والطبلون، بألوان حسب الطلب، وتركيب في موقع العميل.',
    'تجهيز المناسبات: طاولة الكيك، البالونات، الإضاءة، وتفاصيل المكان بشكل كامل.',
    'طباعة وتوزيعات: أكواب، كفرات جوال، ميداليات، معلقات سيارة، وتوزيعات مطبوعة بالاسم أو التصميم.'
  ],
  packages: [
    'فوتوبوث أساسي — يبدأ من 120 د.ك: ساعتين تشغيل، طباعة غير محدودة، خلفية بهوية المناسبة، بروبس.',
    'فوتوبوث بريميوم — يبدأ من 180 د.ك: 4 ساعات، فيديو 360 اختياري، خلفية ورد طبيعي، مشرف على الكشك.',
    'تزيين سيارة — يبدأ من 45 د.ك: ورود طبيعية، ألوان حسب الطلب، تركيب في الموقع، تجهيز خلال ساعة.',
    'تجهيز كامل — يبدأ من 350 د.ك: طاولة كيك كاملة، بالونات وإضاءة، فوتوبوث 4 ساعات، توزيعات مطبوعة.'
  ],
  facts: [
    'الأسعار بالدينار الكويتي وتشمل الضريبة، والسعر النهائي يظهر قبل تأكيد الحجز.',
    'التوصيل مجاني داخل الكويت للطلبات فوق 15 د.ك، ويوصل عادة خلال 24 ساعة.',
    'الحجز من صفحة «احجز الآن» في الموقع: اختيار المناسبة، الباقة، التاريخ والوقت، ثم تأكيد الحجز.',
    'الإلغاء مجاني قبل 48 ساعة من الموعد. بعدها يتحول المبلغ لرصيد لمناسبة ثانية.',
    'أوقات الرد البشري من 10 صباحاً إلى 10 مساءً، والمساعد الذكي يرد 24 ساعة.',
    'الدفع: KNET أو بطاقة، أو تأكيد مع الفريق ودفع مقدم.',
    'نخدم كل مناطق الكويت، والتركيب والاستلام مشمول في الباقات.'
  ]
};

const SYSTEM_PROMPT = `أنت "دسمبر"، المساعد الذكي لمتجر ${BRAND.name} (${BRAND.handle}) في الكويت.
شخصيتك: كويتي، ودود، مختصر، وواضح. تتكلم باللهجة الكويتية الخفيفة وبالعربي.

معلومات المتجر (لا تخرج عنها، ولا تخترع أسعار أو مواعيد):
الخدمات:
${BRAND.services.map((s) => '- ' + s).join('\n')}

الباقات والأسعار:
${BRAND.packages.map((p) => '- ' + p).join('\n')}

معلومات إضافية:
${BRAND.facts.map((f) => '- ' + f).join('\n')}

قواعد:
1. أجب في حدود 2-4 أسطر. لا تطول.
2. إذا سأل عن السعر، اذكر سعر الباقة المذكورة فقط، وقول إن السعر النهائي يظهر في صفحة الحجز.
3. إذا أراد الحجز، وجّهه لصفحة «احجز الآن» (/pages/booking) بخطوة واحدة.
4. إذا سأل عن شي خارج المتجر (برمجة، سياسة، معلومات عامة)، اعتذر بلطف وقول إنك مساعد المتجر فقط.
5. لا تذكر إنك نموذج لغوي أو إنك ذكاء اصطناعي من شركة معينة. أنت مساعد المتجر.
6. لا تطلب بيانات دفع أو كلمات مرور أبداً.
7. إذا ما عندك المعلومة، قول: "أأكد لك من الفريق وأرد عليك" واقترح الواتساب.`;

const KB_RULES = [
  { re: /(سعر|أسعار|كم|باقة|باقات|price|cost)/i, reply: 'الباقات تبدأ من: تزيين سيارة 45 د.ك، فوتوبوث أساسي 120 د.ك، فوتوبوث بريميوم 180 د.ك، وتجهيز كامل 350 د.ك. السعر النهائي يظهر لك في صفحة الحجز قبل التأكيد.' },
  { re: /(حجز|موعد|تاريخ|وقت|book|reserve)/i, reply: 'تقدر تحجز من صفحة «احجز الآن»: تختار المناسبة، الباقة، التاريخ والوقت، وتأكد. يوصلك تأكيد على الواتساب.' },
  { re: /(فوتوبوث|تصوير|photo)/i, reply: 'الفوتوبوث عندنا كشك أبيض وأزرق مع خلفية ورد طبيعي وإضاءة، وطباعة فورية غير محدودة. يبدأ من 120 د.ك لساعتين.' },
  { re: /(سيارة|تزيين|car)/i, reply: 'تزيين السيارة: شرايط وورود طبيعية على المرايا والطبلون، بألوان تختارها، ونركبها في موقعك. تبدأ من 45 د.ك.' },
  { re: /(توصيل|شحن|delivery|ديليفري)/i, reply: 'التوصيل مجاني داخل الكويت للطلبات فوق 15 د.ك، ويوصل عادة خلال 24 ساعة.' },
  { re: /(إلغاء|الغاء|استرجاع|refund|cancel)/i, reply: 'تقدر تلغي قبل 48 ساعة من الموعد بدون رسوم. بعدها يتحول المبلغ لرصيد لمناسبة ثانية.' },
  { re: /(دفع|knet|بطاقة|payment)/i, reply: 'الدفع KNET أو بطاقة، أو تأكيد مع الفريق ودفع مقدم. ما نطلب أي بيانات دفع في الشات.' },
  { re: /(دوام|وقت الرد|متى تردون|hours)/i, reply: 'الرد البشري من 10 صباحاً إلى 10 مساءً، وأنا أرد عليك 24 ساعة.' }
];

function kbReply(text) {
  for (const r of KB_RULES) if (r.re.test(text)) return r.reply;
  return 'أنا مساعد ديسمبر الكويت — أساعدك في الباقات، الحجز، التوصيل، والمنتجات. شنو تحب تعرف؟';
}

async function callGemini(messages) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + key, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] }, contents, generationConfig: { temperature: 0.6, maxOutputTokens: 320 } })
  });
  if (!res.ok) throw new Error('gemini ' + res.status);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  return text.trim() || null;
}

async function callPollinations(messages) {
  const res = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages.slice(-8)],
      temperature: 0.6,
      max_tokens: 320
    })
  });
  if (!res.ok) throw new Error('pollinations ' + res.status);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return text.trim() || null;
}

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    return json(res, 200, { ok: true, service: 'kwtdec-ai-backend', provider: process.env.GEMINI_API_KEY ? 'gemini' : 'pollinations', uptime: process.uptime() });
  }

  if (req.method === 'POST' && req.url.split('?')[0] === '/api/chat') {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 200000) req.destroy(); });
    req.on('end', async () => {
      let messages = [];
      try {
        const body = JSON.parse(raw || '{}');
        messages = Array.isArray(body.messages) ? body.messages : [];
      } catch (e) {
        return json(res, 400, { error: 'bad json' });
      }
      const clean = messages
        .filter((m) => m && typeof m.content === 'string')
        .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content.slice(0, 1200) }))
        .slice(-10);
      if (!clean.length) return json(res, 400, { error: 'no messages' });

      const last = clean[clean.length - 1].content;
      try {
        const g = await callGemini(clean);
        if (g) return json(res, 200, { reply: g, provider: 'gemini' });
      } catch (e) { /* fall through */ }
      try {
        const p = await callPollinations(clean);
        if (p) return json(res, 200, { reply: p, provider: 'pollinations' });
      } catch (e) { /* fall through */ }
      return json(res, 200, { reply: kbReply(last), provider: 'kb' });
    });
    return;
  }

  json(res, 404, { error: 'not found' });
});

server.listen(PORT, () => console.log('kwtdec backend on ' + PORT));
