import type { LanguageCode } from "./translations";

const zhTW = {
  title: "意見箱", drag: "拖曳或使用方向鍵移動", bug: "回報錯誤", suggestion: "提出建議",
  problem: "遇到了什麼問題？", idea: "你希望我們改進什麼？",
  bugHint: "請說明操作步驟、預期結果和實際情況。", ideaHint: "分享你的想法，或告訴我們哪裡可以更好。",
  note: "會一併傳送目前頁面路徑及語言。請勿填寫個人資料。",
  submit: "送出意見", thanks: "謝謝！我們已收到你的意見。",
};

export const FEEDBACK_COPY: Record<LanguageCode, typeof zhTW> = {
  "zh-CN": {
    title: "建议箱", drag: "拖动或用方向键移动", bug: "报告错误", suggestion: "填写建议",
    problem: "遇到了什么问题？", idea: "你希望我们改进什么？",
    bugHint: "请描述操作步骤、预期结果和实际情况。", ideaHint: "分享你的想法，或告诉我们哪里可以做得更好。",
    note: "会一并发送当前页面路径和语言。请勿填写个人隐私信息。",
    submit: "提交反馈", thanks: "谢谢！我们已收到你的反馈。",
  },
  "zh-TW": zhTW,
  yue: {
    ...zhTW, drag: "拖動或用方向鍵移動", bug: "報告錯誤", suggestion: "提建議",
    problem: "你遇到咩問題？", idea: "你想我哋改善啲咩？",
    bugHint: "請講下做咗咩、預期會點，同埋實際發生咗咩事。", ideaHint: "分享你嘅諗法，或者話畀我哋知邊度可以做得更好。",
    note: "會一併傳送呢頁嘅路徑同語言。請唔好填個人資料。",
    submit: "提交意見", thanks: "多謝！我哋收到你嘅意見喇。",
  },
  en: {
    title: "Feedback", drag: "Drag or use the arrow keys to move", bug: "Report a bug", suggestion: "Suggest an idea",
    problem: "What went wrong?", idea: "What would you like us to improve?",
    bugHint: "What did you do, what did you expect, and what happened?", ideaHint: "Share your idea or tell us what would make this page more useful.",
    note: "Includes the page path and language. Please leave out personal information.",
    submit: "Send feedback", thanks: "Thank you! We received your feedback.",
  },
  es: {
    title: "Buzón de sugerencias", drag: "Arrastra o usa las flechas para mover", bug: "Informar de un error", suggestion: "Sugerir una idea",
    problem: "¿Qué salió mal?", idea: "¿Qué te gustaría que mejoráramos?",
    bugHint: "¿Qué hiciste, qué esperabas y qué ocurrió?", ideaHint: "Comparte tu idea o cuéntanos cómo mejorar esta página.",
    note: "Se incluyen la ruta de la página y el idioma. Evita incluir datos personales.",
    submit: "Enviar comentario", thanks: "¡Gracias! Recibimos tu comentario.",
  },
};
