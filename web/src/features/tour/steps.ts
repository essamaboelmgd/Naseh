export interface TourStep {
  route: string;
  /** Matches a `data-tour` attribute. Without one, or when nothing shows it, the card is centred. */
  anchor?: string;
  title: string;
  body: string;
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    route: '/',
    anchor: 'summary',
    title: 'أهلاً بيك في ناصح',
    body: 'ناصح بيجمع فلوسك في مكان واحد ويقولك رايحة فين. دي الرئيسية: منها بتبص على ملخص شهرك، صرفت كام ودخلك كام.',
  },
  {
    route: '/',
    anchor: 'safe-to-spend',
    title: 'تقدر تصرف النهارده',
    body: 'ناصح بيحسب كام تصرف النهارده من غير ما تخرب خطة الشهر، بعد الفواتير والأهداف.',
  },
  {
    route: '/',
    anchor: 'record',
    title: 'سجّل أي عملية',
    body: 'أهم زرار في ناصح. اضغط عليه وسجّل مصروف أو دخل أو تحويل في ثواني.',
  },
  {
    route: '/transactions',
    anchor: 'transactions',
    title: 'دوّر في عملياتك',
    body: 'اكتب اسم المحل أو الملاحظة وهتلاقي العملية، أو فلتر بالنوع والحساب والفئة. اضغط على أي عملية تعدّلها.',
  },
  {
    route: '/accounts',
    anchor: 'accounts',
    title: 'حساباتك',
    body: 'البنك والمحفظة والكاش. ضيف حساب من هنا وكل مصروف هيتسجل عليه.',
  },
  {
    route: '/budgets',
    anchor: 'budgets',
    title: 'ميزانياتك',
    body: 'حط سقف للأكل أو المواصلات أو أي فئة، وهنقولك لما تقرّب منه.',
  },
  {
    route: '/plan',
    anchor: 'plan',
    title: 'خطتك المالية',
    body: 'درجة من 100 لصحتك المالية، وتوزيع دخلك بين الضروريات والرغبات والادخار.',
  },
  {
    route: '/recurring',
    anchor: 'recurring',
    title: 'التزاماتك',
    body: 'سجّل الإيجار والاشتراكات والأقساط هنا، وهنفكّرك قبل ميعادها وتتحسب لك من دلوقتي.',
  },
  {
    route: '/goals',
    anchor: 'goals',
    title: 'أهدافك',
    body: 'طوارئ أو عربية أو مصيف: حدّد المبلغ وحوّش له كل شهر.',
  },
  {
    route: '/net-worth',
    anchor: 'net-worth',
    title: 'صافي ثروتك',
    body: 'كل اللي بتملكه ناقص اللي عليك في رقم واحد، وتشوف بيتغير إزاي مع الوقت.',
  },
  {
    route: '/investments',
    anchor: 'investments',
    title: 'استثماراتك',
    body: 'ضيف الأسهم والشهادات والعملات الرقمية والعقارات وتابع قيمتها وربحها.',
  },
  {
    route: '/gold',
    anchor: 'gold',
    title: 'دهبك',
    body: 'سجّل الدهب اللي عندك بالوزن والعيار، وناصح يحسب قيمته بآخر سعر متسجل.',
  },
  {
    route: '/debts',
    anchor: 'debts',
    title: 'الديون والسلف',
    body: 'سجّل اللي ليك واللي عليك لكل شخص، وسدّد على دفعات.',
  },
  {
    route: '/splits',
    anchor: 'splits',
    title: 'تقسيم الفواتير',
    body: 'خرجتوا مع بعض؟ اكتب الحساب واختار مين كان معاك، ونصيب كل واحد يتحسب.',
  },
  {
    route: '/family',
    anchor: 'family',
    title: 'العيلة',
    body: 'ميزانية مشتركة للبيت. اعمل عيلة أو انضم بكود، وإنت اللي تحدد تشارك إيه.',
  },
  {
    route: '/naseh',
    anchor: 'assistant',
    title: 'اسأل ناصح',
    body: 'اكتب سؤالك بالمصري، زي «صرفت كام على الأكل؟». الميزة دي مع بريميوم.',
  },
  {
    route: '/capture',
    anchor: 'capture',
    title: 'التسجيل التلقائي',
    body: 'كشف حساب أو إيصال أو رسالة بنك: ناصح يجهّز العمليات وإنت تراجعها قبل ما تتسجل.',
  },
  {
    route: '/tasks',
    anchor: 'tasks',
    title: 'المهام والمواعيد',
    body: 'اكتب اللي وراك ومواعيد الدفع، وخلّي ناصح يفكّرك.',
  },
  {
    route: '/habits',
    anchor: 'habits',
    title: 'العادات',
    body: 'ضيف عادة وعلّم عليها كل يوم، وشوف التزامك على مدار الشهر.',
  },
  {
    route: '/settings',
    anchor: 'settings',
    title: 'الإعدادات',
    body: 'اللغة والشكل الفاتح أو الداكن والإشعارات وإخفاء الأرصدة وتصدير بياناتك.',
  },
  {
    route: '/',
    title: 'جاهز تبدأ',
    body: 'سجّل أول عملية وناصح هيتولى الباقي. لو نسيت حاجة، الجولة موجودة في القائمة في أي وقت.',
  },
];
