import type { LanguageCode } from "./translations";

const en = {
  sourcePage: "Source page",
  title: "Admin dashboard", compose: "New post", preview: "Preview", edit: "Edit", publish: "Publish to forum",
  audience: "Members will see this post from CaliGuide.", photos: "Up to 6 images, 8 MB each", remove: "Remove",
  save: "Save status", conflict: "This record has changed. Refresh and try again.", duplicate: "This post already exists. Check the forum.", users: "Users", feedback: "Feedback", guides: "Guide reports", forum: "Forum reports",
  refresh: "Refresh", denied: "This account does not have administrator access.", loading: "Loading…", empty: "No matching records.",
  total: "Total", search: "Search this page by name, email or ID", registered: "Registered", last: "Last sign-in",
  verified: "Verified", pending: "Unverified", previous: "Previous", next: "Next",
  kind: "All types", suggestion: "Suggestion", bug: "Bug", status: "All statuses", open: "Open", reviewing: "In review",
  resolved: "Resolved", dismissed: "Dismissed", post: "Post", comment: "Comment",
};
const cn: typeof en = {
  sourcePage: "来源页面",
  title: "管理后台", compose: "发帖", preview: "预览", edit: "返回编辑", publish: "确认发布到论坛",
  audience: "帖子将以 CaliGuide 名义发布，所有登录用户可见。", photos: "最多 6 张，每张不超过 8 MB", remove: "移除",
  save: "保存状态", conflict: "记录已变动，请刷新后重试。", duplicate: "帖子已存在，请前往论坛查看。", users: "注册用户", feedback: "建议箱", guides: "指南纠错", forum: "论坛举报",
  refresh: "刷新", denied: "当前账号没有管理员权限。", loading: "正在加载…", empty: "没有符合条件的记录。",
  total: "总数", search: "在本页搜索姓名、邮箱或 ID", registered: "注册时间", last: "上次登录",
  verified: "邮箱已验证", pending: "邮箱未验证", previous: "上一页", next: "下一页",
  kind: "全部类型", suggestion: "建议", bug: "故障", status: "全部状态", open: "待处理", reviewing: "处理中",
  resolved: "已解决", dismissed: "已忽略", post: "帖子", comment: "评论",
};
const tw: typeof en = {
  sourcePage: "來源頁面",
  title: "管理後台", compose: "發文", preview: "預覽", edit: "返回編輯", publish: "確認發佈到論壇",
  audience: "文章會以 CaliGuide 名義發佈，所有已登入用戶可見。", photos: "最多 6 張，每張不超過 8 MB", remove: "移除",
  save: "儲存狀態", conflict: "記錄已變動，請重新整理再試。", duplicate: "文章已存在，請前往論壇查看。", users: "註冊用戶", feedback: "意見箱", guides: "指南勘誤", forum: "論壇檢舉",
  refresh: "重新整理", denied: "此帳號沒有管理員權限。", loading: "載入中…", empty: "沒有符合條件的記錄。",
  total: "總數", search: "在本頁搜尋姓名、電郵或 ID", registered: "註冊時間", last: "上次登入",
  verified: "電郵已驗證", pending: "電郵未驗證", previous: "上一頁", next: "下一頁",
  kind: "全部類型", suggestion: "建議", bug: "錯誤", status: "全部狀態", open: "待處理", reviewing: "處理中",
  resolved: "已解決", dismissed: "已忽略", post: "貼文", comment: "留言",
};
const es: typeof en = {
  sourcePage: "Página de origen",
  title: "Administración", compose: "Crear publicación", preview: "Vista previa", edit: "Editar", publish: "Publicar en el foro",
  audience: "Los miembros verán esta publicación de CaliGuide.", photos: "Hasta 6 imágenes de 8 MB cada una", remove: "Quitar",
  save: "Guardar estado", conflict: "El registro ha cambiado. Actualiza e inténtalo de nuevo.", duplicate: "La publicación ya existe. Consulta el foro.", users: "Usuarios", feedback: "Buzón", guides: "Avisos de guías", forum: "Denuncias del foro",
  refresh: "Actualizar", denied: "Esta cuenta no tiene permisos de administración.", loading: "Cargando…", empty: "No hay resultados.",
  total: "Total", search: "Buscar nombre, correo o ID en esta página", registered: "Registro", last: "Último acceso",
  verified: "Verificado", pending: "Sin verificar", previous: "Anterior", next: "Siguiente",
  kind: "Todos los tipos", suggestion: "Sugerencia", bug: "Error", status: "Todos los estados", open: "Pendiente", reviewing: "En revisión",
  resolved: "Resuelto", dismissed: "Descartado", post: "Publicación", comment: "Comentario",
};
export const ADMIN_COPY: Record<LanguageCode, typeof en> = { en, "zh-CN": cn, "zh-TW": tw, yue: tw, es };
