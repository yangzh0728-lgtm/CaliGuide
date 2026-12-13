import { ADMIN_COPY } from "../i18n/adminCopy";
import { donationCopy } from "../i18n/donationCopy";
import { translate, type LanguageCode } from "../i18n/translations";
import { getAppRouteFromPath, getAppRoutePath } from "./appRoutes";
import { getLocalizedBlogArticle } from "./blogLocalization";
import { getForumDiscussion } from "./forumContent";
import { getInstitution } from "./institutions";
import { getLegalDocument } from "./legalContent";
import { getLegalPageFromPath, getLegalPagePath } from "./legalRoutes";
import { isSupabaseUuid } from "./uuid";

export function getFeedbackSource(page: string | undefined, language: LanguageCode): { title: string; href?: string } {
  const t = (key: string) => translate(language, key);
  const admin = ADMIN_COPY[language];
  if (!page) return { title: "—" };
  if (page === "/auth") return { title: t("auth.signIn") };
  if (page === "/404") return { title: t("page.notFound") };
  if (page === "/forum/detail") return { title: admin.post };

  const legal = getLegalPageFromPath(page);
  if (legal) return { title: getLegalDocument(legal, language).title, href: getLegalPagePath(legal) };

  // Feedback is submitted by visitors. Only link paths reconstructed by our router.
  const route = getAppRouteFromPath(page);
  if (!route) return { title: page };
  const href = getAppRoutePath(route);
  if (href !== page) return { title: page };
  switch (route.page) {
    case "blog":
      return { title: getLocalizedBlogArticle(route.articleId, language)?.title ?? t("nav.guides"), href };
    case "recommended":
      return { title: route.groupId ? [t("nav.guides"), t("recommended.group." + route.groupId)].join(" · ") : t("nav.guides"), href };
    case "agencies":
      return { title: getInstitution(route.institutionId ?? "")?.name ?? t("agencies.title"), href };
    case "forumDetail": {
      const post = getForumDiscussion(route.discussionId);
      if (!post && !isSupabaseUuid(route.discussionId)) return { title: page };
      return { title: post?.title ?? admin.post, href };
    }
    case "donate": return { title: donationCopy[language].entry, href };
    case "admin": return { title: admin.title, href };
    default: return { title: t("nav." + route.page), href };
  }
}
