const r = (name, team, desc) => ({ name, team, desc });
export const ROLES = {
  citizen: r("مواطن صالح", "town", "يكتشف الحقيقة ويصوت للقضاء على المافيا"),
  doctor: r("طبيب", "town", "ينقذ لاعباً كل ليلة، ونفسه مرة واحدة فقط"),
  detective: r("محقق", "town", "يتحقق من هوية لاعب كل ليلة"),
  elder: r("شيخ الصالحين", "town", "صوته بصوتين"),
  bodyguard: r("الحارس الشخصي", "town", "يموت بدلاً ممن يحميه"),
  watcher: r("المراقب", "town", "يعرف الأدوار التي زارت من يراقبه"),
  mafia: r("مافيا", "mafia", "يختار مع العصابة ضحية الليلة"),
  godfather: r(
    "شيخ المافيا",
    "mafia",
    "قائد المافيا، يخدع المحقق في أول تحقيق",
  ),
  silencer: r("المُسكِّت", "mafia", "يمنع لاعباً من الكلام في النهار التالي"),
  jester: r("المهرج", "solo", "يفوز إذا أخرجه التصويت"),
  killer: r("القاتل المتسلسل", "solo", "يقتل وحده ويفوز إذا بقي أخيراً"),
};
export const TEAMS = { town: "المدينة", mafia: "المافيا", solo: "مستقل" };
export const SPECIALS = Object.keys(ROLES).filter(
  (k) => k !== "citizen" && k !== "mafia",
);
