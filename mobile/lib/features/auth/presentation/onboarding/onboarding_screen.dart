import '../../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/naseh_button.dart';
import 'onboarding_illustrations.dart';
import '../../../../core/localization/app_language.dart';

class _Slide {
  const _Slide(this.picture, this.title, this.body);

  final Widget picture;
  final String title;
  final String body;
}

const _slides = [
  _Slide(
    AutoRecordIllustration(),
    'راجع مصاريفك بسهولة',
    'اختار رسائل البنك اللي عايز تراجعها، وناصح يساعدك تسجّلها بعد ما تتأكد من تفاصيل العملية.',
  ),
  _Slide(
    SafeToSpendIllustration(),
    'اعرف تقدر تصرف كام النهارده',
    'حط خطة لشهرك مرة واحدة، وناصح يقولك كل يوم المبلغ اللي تقدر تصرفه من غير ما تلمس الادخار.',
  ),
  _Slide(
    TalkIllustration(),
    'كلم ناصح زي ما بتكلم صاحبك',
    'اكتب أو سجل صوتك بالمصري وراجع تفاصيل العملية قبل التسجيل.',
  ),
];

/// The three intro slides. [onDone] runs on «تخطي» and on the last button.
class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, required this.onDone});

  final VoidCallback onDone;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _pages = PageController();
  int _index = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _next() {
    if (_index == _slides.length - 1) return widget.onDone();
    _pages.nextPage(
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOut,
    );
  }

  @override
  Widget build(BuildContext context) {
    final last = _index == _slides.length - 1;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 34),
          child: Column(
            children: [
              SizedBox(
                height: 100,
                child: Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(
                    onPressed: widget.onDone,
                    style: TextButton.styleFrom(
                      padding: EdgeInsets.zero,
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      foregroundColor: NasehPalette.of(context).muted,
                    ),
                    child: NasehText('تخطي', style: NasehType.bodyStrong),
                  ),
                ),
              ),
              const SizedBox(height: 20),
              Expanded(
                child: PageView(
                  controller: _pages,
                  onPageChanged: (index) => setState(() => _index = index),
                  children: [for (final slide in _slides) _Page(slide)],
                ),
              ),
              const SizedBox(height: 20),
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: _Dots(count: _slides.length, current: _index),
              ),
              const SizedBox(height: 20),
              NasehButton(
                label: last
                    ? tr('يلا نبدأ', 'Let\'s start')
                    : tr('التالي', 'Next'),
                icon: last
                    ? null
                    : Directionality.of(context) == TextDirection.rtl
                    ? Lucide.chevronLeft
                    : Lucide.chevronRight,
                onPressed: _next,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Page extends StatelessWidget {
  const _Page(this.slide);

  final _Slide slide;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(child: slide.picture),
        const SizedBox(height: 20),
        NasehText(slide.title, style: NasehType.h1),
        const SizedBox(height: 10),
        NasehText(
          slide.body,
          style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
        ),
      ],
    );
  }
}

class _Dots extends StatelessWidget {
  const _Dots({required this.count, required this.current});

  final int count;
  final int current;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < count; i++) ...[
          if (i > 0) const SizedBox(width: 6),
          AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            width: i == current ? 24 : 8,
            height: 8,
            decoration: BoxDecoration(
              color: i == current
                  ? NasehPalette.of(context).ink
                  : NasehPalette.of(context).line,
              borderRadius: BorderRadius.circular(NasehRadius.pill),
            ),
          ),
        ],
      ],
    );
  }
}
