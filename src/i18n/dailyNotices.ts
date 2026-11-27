import type { LanguageCode } from './translations';

type DailyNotices = {
  source: string;
  resource: string;
  event: string;
  disclaimer: string;
  banner: string;
  heading: string;
  paragraphs: string[];
  cookieHeading: string;
  cookieParagraphs: string[];
};

export const dailyNotices: Record<LanguageCode, DailyNotices> = {
  'zh-CN': {
    source: '信息来源',
    resource: '仅供参考，不保证可领取。优惠、价格、库存和资格以提供方及你的账户实际显示为准；领取或出发前请核对原始条款。',
    event: '仅供参考，不保证有名额或可入场。时间、费用、适合年龄及报名要求以主办方最新公告为准；出发前请确认。',
    disclaimer: '资源与活动免责声明',
    banner: '日常优惠、免费资源和活动信息仅供参考，是否适用以提供方确认为准。',
    heading: '日常优惠、免费资源与附近活动',
    paragraphs: [
      'CaliGuide 整理第三方公开信息，卡片标注原始来源以及采集或核对时间。收录、采集成功或来源核对不代表提供方认可本网站，也不代表已经验证你的个人资格、账户优惠、库存或报名名额。',
      '优惠可能仅限指定账户、会员、支付方式、地区或门店，并有最低消费、数量和次数限制。免费资源可能受居住地、收入、库存或领取文件要求限制；活动可能有年龄、监护、门票和预约条件。免费、折扣或会员权益不一定免除税费、配送费、停车费或会员费；以原始条款、账户和结账或报名页面为准。',
      '金额、价格、地点、日期、名额和活动状态可能在两次更新之间变化，优惠可能提前结束，活动可能取消或售罄。采集和翻译可能存在遗漏、延迟或错误；自动下架不能保证实时准确。未注明截止日期不代表永久有效，推算日期也不是官方确认的截止时间。',
      'CaliGuide 不承诺领取成功、节省金额、预约成功或获得入场资格，也不代替商家或主办方确认资格。请在购买、领取、报名或出发前查阅原始链接并联系提供方；不要仅依赖本站摘要。发现失效信息可通过联系与支援页面反馈。Cookie 选择只管理本站存储偏好，不代表放弃任何依法享有的权利。',
    ],
    cookieHeading: '日常板块与外部来源',
    cookieParagraphs: [
      '日常板块的地区、分类、年龄和关键词筛选保存在当前页面 URL 中；分享链接可能包含这些筛选内容。浏览卡片不需要登录商家或主办方账户。',
      '原始来源、领取和报名链接会打开第三方网站。这些网站可能使用自己的 Cookie、分析工具或账户服务，受其隐私政策和条款约束；CaliGuide 的隐私选择不会替你设置外部网站的偏好。',
      '接受或拒绝可选 Cookie 均不影响查看日常资源。Cookie 选择不构成领取或报名，也不能确认优惠适用；请另行阅读资源与活动免责声明。',
    ],
  },
  en: {
    source: 'Source',
    resource: 'For reference only; availability is not guaranteed. Offers, prices, stock and eligibility depend on the provider and your account. Check the original terms before claiming or visiting.',
    event: 'For reference only; a place or admission is not guaranteed. Confirm current times, fees, age guidance and booking requirements with the organizer before visiting.',
    disclaimer: 'Resource & event disclaimer',
    banner: 'Offers, free resources and events are for reference; availability and eligibility must be confirmed with the provider.',
    heading: 'Everyday offers, free resources and nearby events',
    paragraphs: [
      'CaliGuide summarizes third-party public information. Cards link to the original source and show retrieval or review times. Inclusion, successful retrieval or source review does not imply provider endorsement or verification of your eligibility, account offers, stock or places.',
      'Offers may be limited to selected accounts, memberships, payment methods, regions or stores, with minimum spends and quantity limits. Free resources may require residency, income eligibility or documents. Events may have age, supervision, ticket and booking requirements. Free or discounted benefits may still involve taxes, delivery, parking or membership fees. Check original terms and the account, checkout or registration page.',
      'Amounts, prices, locations, dates, capacity and status may change between updates. Offers may end early and events may be cancelled or sell out. Retrieval and translation can contain omissions, delays or errors; automatic removal does not guarantee real-time accuracy. An unstated deadline is not indefinite validity, and an estimated date is not an officially confirmed deadline.',
      'CaliGuide does not promise successful redemption, savings, reservations or admission, and cannot confirm eligibility for providers. Check original links and contact the provider before purchasing, claiming, registering or travelling. Report outdated information through Contact & Support. Cookie choices manage site storage preferences; they do not waive your legal rights.',
    ],
    cookieHeading: 'Daily resources and external sources',
    cookieParagraphs: [
      'Daily region, category, age and keyword filters are kept in the page URL; shared links may include those filters. Browsing cards does not require signing in to a provider account.',
      'Source, redemption and registration links open third-party websites. Those sites may use their own cookies, analytics or account services under their own privacy policies and terms. CaliGuide Privacy Choices do not set preferences on external sites.',
      'You can view daily resources whether you accept or reject optional cookies. Cookie choices do not claim an offer, register for an event or confirm eligibility. Read the separate resource and event disclaimer.',
    ],
  },
  'zh-TW': {
    source: '資訊來源',
    resource: '僅供參考，不保證可領取。優惠、價格、庫存及資格以提供方與你的帳戶實際顯示為準；領取或出發前請核對原始條款。',
    event: '僅供參考，不保證有名額或可入場。時間、費用、適合年齡及報名要求以主辦方最新公告為準；出發前請確認。',
    disclaimer: '資源與活動免責聲明',
    banner: '日常優惠、免費資源和活動資訊僅供參考，是否適用以提供方確認為準。',
    heading: '日常優惠、免費資源與附近活動',
    paragraphs: [
      'CaliGuide 整理第三方公開資訊，卡片標示原始來源及擷取或核對時間。收錄、擷取成功或來源核對不代表提供方認可本站，也不代表已驗證你的個人資格、帳戶優惠、庫存或報名名額。',
      '優惠可能限指定帳戶、會員、付款方式、地區或門市，並有最低消費、數量和次數限制。免費資源可能受居住地、收入或文件要求限制；活動可能有年齡、監護、門票及預約條件。免費或折扣不一定免除稅費、配送費、停車費或會員費；請以原始條款及帳戶、結帳或報名頁面為準。',
      '金額、價格、地點、日期、名額及狀態可能在更新之間改變，優惠可能提前結束，活動可能取消或售罄。擷取和翻譯可能有遺漏、延遲或錯誤；自動下架不保證即時準確。未註明期限不代表永久有效，推算日期也不是官方確認的截止時間。',
      'CaliGuide 不承諾領取成功、節省金額、預約成功或入場資格，也不代替提供方確認資格。購買、領取、報名或出發前請查閱原始連結並聯絡提供方；失效資訊可透過聯絡與支援頁面回報。Cookie 選擇僅管理本站儲存偏好，不代表放棄依法享有的權利。',
    ],
    cookieHeading: '日常專區與外部來源',
    cookieParagraphs: [
      '日常專區的地區、分類、年齡及關鍵字篩選保存在頁面 URL 中；分享連結可能包含這些條件。瀏覽卡片不需登入提供方帳戶。',
      '來源、領取及報名連結會開啟第三方網站，可能使用自己的 Cookie、分析工具或帳戶服務，適用其隱私權政策及條款。CaliGuide 的隱私權選擇不會設定外部網站的偏好。',
      '接受或拒絕選用 Cookie 均不影響瀏覽日常資源。Cookie 選擇不構成領取或報名，也不確認優惠適用；請另閱資源與活動免責聲明。',
    ],
  },
  yue: {
    source: '資料來源',
    resource: '只供參考，唔保證可以領取。優惠、價錢、存貨同資格以提供方同你帳戶實際顯示為準；領取或出發前請核對原有條款。',
    event: '只供參考，唔保證有位或可以入場。時間、費用、適合年齡同報名要求以主辦方最新公告為準；出發前請確認。',
    disclaimer: '資源同活動免責聲明',
    banner: '日常優惠、免費資源同活動資料只供參考，是否適用要向提供方確認。',
    heading: '日常優惠、免費資源同附近活動',
    paragraphs: [
      'CaliGuide 整理第三方公開資料，卡片列出原始來源同擷取或核對時間。收錄、擷取成功或核對來源唔代表提供方認可本站，亦唔代表已驗證你嘅資格、帳戶優惠、存貨或活動名額。',
      '優惠可能只限指定帳戶、會員、付款方式、地區或分店，並有最低消費、數量同次數限制。免費資源可能有居住地、收入或文件要求；活動可能有年齡、監護、門票同預約條件。免費或折扣未必免除稅費、配送費、泊車費或會員費；請以原始條款同帳戶、結帳或報名頁面為準。',
      '金額、價錢、地點、日期、名額同狀態可能喺更新之間改變，優惠可能提早結束，活動可能取消或售罄。擷取同翻譯可能有遺漏、延遲或錯誤；自動下架唔保證即時準確。冇註明期限唔代表永久有效，推算日期亦唔係官方確認嘅截止時間。',
      'CaliGuide 唔承諾領取成功、慳到幾多、預約成功或入場資格，亦唔會代提供方確認資格。購買、領取、報名或出發前請睇原始連結並聯絡提供方；失效資料可經聯絡與支援頁面回報。Cookie 選擇只管理本站儲存偏好，唔代表放棄法定權利。',
    ],
    cookieHeading: '日常專區同外部來源',
    cookieParagraphs: [
      '日常專區嘅地區、分類、年齡同關鍵字篩選保存在頁面 URL；分享連結可能包含呢啲條件。睇卡片唔使登入提供方帳戶。',
      '來源、領取同報名連結會開啟第三方網站，可能使用自己嘅 Cookie、分析工具或帳戶服務，適用佢哋嘅私隱政策同條款。CaliGuide 嘅私隱選擇唔會設定外部網站嘅偏好。',
      '接受或拒絕可選 Cookie 都可以睇日常資源。Cookie 選擇唔代表領取或報名，亦唔確認優惠適用；請另睇資源同活動免責聲明。',
    ],
  },
  es: {
    source: 'Fuente',
    resource: 'Solo como referencia; no se garantiza la disponibilidad. Ofertas, precios, existencias y requisitos dependen del proveedor y de tu cuenta. Confirma las condiciones antes de canjear o acudir.',
    event: 'Solo como referencia; no se garantiza plaza ni entrada. Confirma horarios, precios, edades y requisitos de reserva con el organizador antes de acudir.',
    disclaimer: 'Aviso sobre recursos y eventos',
    banner: 'Las ofertas, los recursos gratuitos y los eventos son informativos; confirma disponibilidad y requisitos con el proveedor.',
    heading: 'Ofertas, recursos gratuitos y eventos cercanos',
    paragraphs: [
      'CaliGuide resume información pública de terceros. Las tarjetas enlazan la fuente y muestran cuándo se consultó o recopiló. La inclusión o revisión no implica respaldo del proveedor ni verificación de tu elegibilidad, ofertas de cuenta, existencias o plazas.',
      'Las ofertas pueden limitarse a ciertas cuentas, membresías, formas de pago, regiones o tiendas, con mínimos de compra y límites de cantidad. Los recursos gratuitos pueden exigir residencia, ingresos o documentos. Los eventos pueden tener requisitos de edad, supervisión, entradas y reserva. Los beneficios pueden implicar impuestos, envío, estacionamiento o cuotas de membresía. Consulta las condiciones originales y la página de cuenta, pago o inscripción.',
      'Importes, precios, lugares, fechas, plazas y estados pueden cambiar entre actualizaciones. Las ofertas pueden terminar antes y los eventos cancelarse o agotarse. La recopilación y traducción pueden contener errores, omisiones o retrasos; la retirada automática no garantiza precisión en tiempo real. La falta de fecha límite no implica vigencia indefinida; una fecha estimada no es un plazo oficial confirmado.',
      'CaliGuide no promete canjes, ahorros, reservas ni entradas, y no confirma la elegibilidad en nombre del proveedor. Revisa los enlaces originales y contacta al proveedor antes de comprar, canjear, inscribirte o viajar. Informa de datos desactualizados en Contacto y soporte. Las opciones de cookies gestionan el almacenamiento del sitio y no suponen renunciar a tus derechos legales.',
    ],
    cookieHeading: 'Recursos diarios y fuentes externas',
    cookieParagraphs: [
      'Los filtros de región, categoría, edad y búsqueda se conservan en la URL; los enlaces compartidos pueden incluirlos. Ver las tarjetas no requiere iniciar sesión con el proveedor.',
      'Los enlaces de fuentes, canjes e inscripción abren sitios de terceros que pueden usar sus propias cookies, analítica o cuentas bajo sus políticas y condiciones. Las opciones de privacidad de CaliGuide no configuran las preferencias de sitios externos.',
      'Puedes ver los recursos tanto si aceptas como si rechazas cookies opcionales. Elegir cookies no canjea ofertas, no inscribe en eventos ni confirma elegibilidad. Lee el aviso separado sobre recursos y eventos.',
    ],
  },
};
