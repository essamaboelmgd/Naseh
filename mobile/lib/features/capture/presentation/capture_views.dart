import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';

import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../data/capture_models.dart';
import '../../../core/format/format.dart';

String captureMoney(int? amount, String currency) => amount == null
    ? tr('المبلغ غير محدد', 'Amount not set')
    : formatMoney(amount, currency: currency);

String _signedMoney(CaptureDraft draft) => switch (draft.amount) {
  null => captureMoney(null, draft.currency),
  final amount =>
    '${formatSigned(draft.income ? amount : -amount)} '
        '${currencyLabel(draft.currency)}',
};

/// A bank statement only gives the day, so its drafts show no time.
String _draftMoment(CaptureDraft draft, String day) => formatPattern(
  draft.source == CaptureSource.statement ? day : '$day · HH:mm',
  draft.occurredAt,
);

class CaptureRow extends StatelessWidget {
  const CaptureRow({super.key, required this.draft, this.onTap});

  final CaptureDraft draft;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        spacing: 12,
        children: [
          _BadgeIcon(draft.income ? Lucide.arrowDown : Lucide.receipt),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  draft.title.isEmpty
                      ? (draft.sender ??
                            tr('عملية للمراجعة', 'Transaction to review'))
                      : draft.title,
                  style: NasehType.bodyStrong,
                ),
                Text(
                  joinDetails([?draft.sender, _draftMoment(draft, 'd MMMM')]),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ],
            ),
          ),
          Flexible(
            child: Text(_signedMoney(draft), style: NasehType.bodyStrong),
          ),
        ],
      ),
    ),
  );
}

class _BadgeIcon extends StatelessWidget {
  const _BadgeIcon(this.icon);
  final LucideIconData icon;

  @override
  Widget build(BuildContext context) => Container(
    width: 40,
    height: 40,
    decoration: BoxDecoration(
      color: NasehPalette.of(context).brandSoft,
      borderRadius: BorderRadius.circular(12),
    ),
    child: Center(
      child: LucideIcon(icon, color: NasehPalette.of(context).brandInk),
    ),
  );
}

class CapturePage extends StatelessWidget {
  const CapturePage({
    super.key,
    required this.title,
    required this.children,
    this.footer,
  });

  final String title;
  final List<Widget> children;
  final Widget? footer;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: NasehAppBar(title: title, balanced: false),
    body: SafeArea(
      top: false,
      child: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
              children: [
                for (final (index, child) in children.indexed) ...[
                  if (index > 0) const SizedBox(height: 14),
                  child,
                ],
              ],
            ),
          ),
          if (footer != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
              child: footer,
            ),
        ],
      ),
    ),
  );
}

class CaptureNotice extends StatelessWidget {
  const CaptureNotice(this.message, {super.key});
  final String message;

  @override
  Widget build(BuildContext context) => NasehCard(
    color: NasehPalette.of(context).brandSoft,
    bordered: false,
    padding: const EdgeInsets.all(14),
    child: Row(
      spacing: 10,
      children: [
        LucideIcon(Lucide.chat, color: NasehPalette.of(context).brandInk),
        Expanded(
          child: NasehText(
            message,
            style: NasehType.body.copyWith(color: NasehPalette.of(context).ink),
          ),
        ),
      ],
    ),
  );
}

class VoiceCaptureView extends StatelessWidget {
  const VoiceCaptureView({
    super.key,
    required this.onEnterText,
    required this.onCapture,
    required this.onCancel,
    this.busy = false,
    this.transcript,
    this.drafts = const [],
    this.onReview,
  });

  final VoidCallback onEnterText;
  final VoidCallback onCapture;
  final VoidCallback onCancel;
  final bool busy;
  final String? transcript;
  final List<CaptureDraft> drafts;
  final ValueChanged<CaptureDraft>? onReview;

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'سجّل بصوتك',
    footer: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const _IdleWaveform(),
        const SizedBox(height: 12),
        Row(
          textDirection: TextDirection.ltr,
          mainAxisAlignment: MainAxisAlignment.center,
          spacing: 18,
          children: [
            NasehIconButton(
              icon: Lucide.check,
              tooltip: 'راجع النص',
              style: NasehIconStyle.ink,
              onPressed: transcript == null || busy ? null : onEnterText,
              size: 48,
            ),
            _RoundCaptureButton(
              icon: Lucide.mic,
              label: tr('سجّل بصوتك', 'Record with voice'),
              color: NasehColors.brand500,
              foreground: Colors.white,
              busy: busy,
              onPressed: onCapture,
            ),
            NasehIconButton(
              icon: Lucide.close,
              tooltip: 'إلغاء',
              onPressed: busy ? null : onCancel,
              size: 48,
            ),
          ],
        ),
      ],
    ),
    children: [
      if (transcript != null)
        NasehCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 6,
            children: [
              NasehText('اللي سمعته', style: NasehType.caption),
              Text(transcript!, style: NasehType.bodyStrong),
            ],
          ),
        )
      else
        Column(
          children: [
            const CaptureNotice(
              'اضغط للتسجيل. راجع النص وأدخل تفاصيل العملية قبل التسجيل المالي.',
            ),
            TextButton(
              onPressed: onEnterText,
              child: const NasehText('إدخال البيانات يدويًا'),
            ),
          ],
        ),
      if (drafts.isNotEmpty) ...[
        Row(
          children: [
            Expanded(
              child: Text(
                tr(
                  'عمليات للمراجعة · ${drafts.length}',
                  '${drafts.length} transactions to review',
                ),
                style: NasehType.h3,
              ),
            ),
            _StatusPill(
              transcript == null
                  ? tr('إدخال صوتي', 'Voice input')
                  : tr('نص جاهز', 'Text ready'),
            ),
          ],
        ),
        NasehCard(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
          child: Column(
            children: [
              for (final draft in drafts)
                CaptureRow(
                  draft: draft,
                  onTap: onReview == null ? null : () => onReview!(draft),
                ),
            ],
          ),
        ),
      ],
    ],
  );
}

/// The native recognizer owns recording. This is an inactive indicator.
class _IdleWaveform extends StatelessWidget {
  const _IdleWaveform();

  @override
  Widget build(BuildContext context) => Semantics(
    label: nasehTranslate(context, 'مؤشر الصوت غير نشط'),
    child: ExcludeSemantics(
      child: SizedBox(
        height: 48,
        width: double.infinity,
        child: CustomPaint(
          painter: _IdleWaveformPainter(NasehPalette.of(context).subtle),
        ),
      ),
    ),
  );
}

class _IdleWaveformPainter extends CustomPainter {
  const _IdleWaveformPainter(this.inactiveColor);
  final Color inactiveColor;

  @override
  void paint(Canvas canvas, Size size) {
    const heights = [
      8,
      24,
      42,
      30,
      14,
      18,
      12,
      9,
      20,
      38,
      44,
      25,
      16,
      11,
      18,
      29,
      42,
      24,
      12,
      8,
      16,
      10,
      7,
      13,
      8,
    ];
    final paint = Paint()
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    final step = size.width / (heights.length + 1);
    for (final (index, height) in heights.indexed) {
      paint.color = index < 19 ? NasehColors.brand500 : inactiveColor;
      final x = step * (index + 1);
      canvas.drawLine(
        Offset(x, (size.height - height) / 2),
        Offset(x, (size.height + height) / 2),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_IdleWaveformPainter oldDelegate) =>
      inactiveColor != oldDelegate.inactiveColor;
}

class _StatusPill extends StatelessWidget {
  const _StatusPill(this.label);
  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: NasehPalette.of(context).brandSoft,
      borderRadius: BorderRadius.circular(20),
    ),
    child: NasehText(
      label,
      style: NasehType.captionMedium.copyWith(
        color: NasehPalette.of(context).brandInk,
      ),
    ),
  );
}

class ReceiptCameraView extends StatelessWidget {
  const ReceiptCameraView({
    super.key,
    required this.onEnterText,
    required this.onCapture,
    this.busy = false,
    this.onPending,
  });
  final VoidCallback onEnterText;
  final VoidCallback onCapture;
  final bool busy;
  final VoidCallback? onPending;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xff141719),
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                NasehIconButton(
                  icon: Lucide.close,
                  tooltip: 'إغلاق',
                  style: NasehIconStyle.ink,
                  onPressed: () => Navigator.maybePop(context),
                ),
                NasehText(
                  'تصوير الإيصال',
                  style: NasehType.bodyStrong.copyWith(color: Colors.white),
                ),
              ],
            ),
            Expanded(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: 300,
                    maxHeight: 420,
                  ),
                  child: AspectRatio(
                    aspectRatio: 300 / 420,
                    child: CustomPaint(
                      painter: const _ScanCorners(),
                      child: Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: NasehText(
                            'صوّر الإيصال أو اختار صورة محفوظة.',
                            textAlign: TextAlign.center,
                            style: NasehType.body.copyWith(
                              color: Colors.white70,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            _RoundCaptureButton(
              icon: Lucide.camera,
              label: 'التقط إيصال',
              color: Colors.white,
              foreground: NasehColors.ink900,
              busy: busy,
              onPressed: onCapture,
            ),
            NasehText(
              'التقط إيصال',
              style: NasehType.caption.copyWith(color: Colors.white70),
            ),
            TextButton(
              onPressed: onEnterText,
              child: const NasehText(
                'إدخال بيانات الإيصال يدويًا',
                style: TextStyle(color: Colors.white70),
              ),
            ),
            if (onPending != null)
              TextButton(
                onPressed: onPending,
                child: const NasehText('إيصالات للمراجعة'),
              ),
          ],
        ),
      ),
    ),
  );
}

class _RoundCaptureButton extends StatelessWidget {
  const _RoundCaptureButton({
    required this.icon,
    required this.label,
    required this.color,
    required this.foreground,
    required this.busy,
    required this.onPressed,
  });

  final LucideIconData icon;
  final String label;
  final Color color;
  final Color foreground;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: nasehTranslate(context, label),
    child: Material(
      color: color,
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: busy ? null : onPressed,
        child: SizedBox.square(
          dimension: 76,
          child: Center(
            child: busy
                ? CircularProgressIndicator(color: foreground)
                : LucideIcon(icon, size: 30, color: foreground),
          ),
        ),
      ),
    ),
  );
}

class _ScanCorners extends CustomPainter {
  const _ScanCorners();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = NasehColors.brand500
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round;
    for (final (x, y, dx, dy) in [
      (0.0, 0.0, 1.0, 1.0),
      (size.width, 0.0, -1.0, 1.0),
      (0.0, size.height, 1.0, -1.0),
      (size.width, size.height, -1.0, -1.0),
    ]) {
      final path = Path()
        ..moveTo(x + dx * 36, y)
        ..lineTo(x + dx * 8, y)
        ..quadraticBezierTo(x, y, x, y + dy * 8)
        ..lineTo(x, y + dy * 36);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_ScanCorners oldDelegate) => false;
}

class ReceiptReviewView extends StatelessWidget {
  const ReceiptReviewView({
    super.key,
    required this.draft,
    required this.onReview,
    required this.onConfirm,
    this.ocrText,
    this.categories = const [],
    this.categoryId,
    this.onCategorySelected,
    this.busy = false,
  });

  final CaptureDraft draft;
  final VoidCallback onReview;
  final VoidCallback? onConfirm;
  final bool busy;
  final String? ocrText;
  final List<Category> categories;
  final String? categoryId;
  final ValueChanged<Category>? onCategorySelected;

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'راجع الإيصال',
    footer: NasehButton(
      label: tr(
        'سجّل ${captureMoney(draft.amount, draft.currency)}',
        'Record ${captureMoney(draft.amount, draft.currency)}',
      ),
      icon: Lucide.check,
      loading: busy,
      onPressed: onConfirm,
    ),
    children: [
      NasehCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Row(
              spacing: 10,
              children: [
                const _BadgeIcon(Lucide.bag),
                Expanded(
                  child: Text(
                    draft.title.isEmpty ? tr('إيصال', 'Receipt') : draft.title,
                    style: NasehType.bodyStrong,
                  ),
                ),
                TextButton(
                  onPressed: onReview,
                  child: const NasehText('تعديل'),
                ),
              ],
            ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              spacing: 6,
              children: [
                Text(formatAmount(draft.amount), style: NasehType.numberXl),
                Text(currencyLabel(draft.currency), style: NasehType.caption),
              ],
            ),
            Text(
              _draftMoment(draft, 'd MMMM y'),
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          ],
        ),
      ),
      const CaptureNotice('راجع المبلغ والحساب والفئة قبل التسجيل.'),
      if (categories.isNotEmpty && onCategorySelected != null) ...[
        const SectionHeader(title: 'الفئة'),
        NasehCard(
          child: Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final category in categories)
                NasehChip(
                  label: category.ref.name,
                  icon: categoryIcon(category.ref.icon),
                  selected: category.id == categoryId,
                  onTap: () => onCategorySelected!(category),
                ),
            ],
          ),
        ),
      ],
      if (ocrText != null && ocrText!.trim().isNotEmpty)
        _ReceiptTextDetails(text: ocrText!),
    ],
  );
}

class _ReceiptTextDetails extends StatefulWidget {
  const _ReceiptTextDetails({required this.text});
  final String text;

  @override
  State<_ReceiptTextDetails> createState() => _ReceiptTextDetailsState();
}

class _ReceiptTextDetailsState extends State<_ReceiptTextDetails> {
  bool _all = false;

  @override
  Widget build(BuildContext context) {
    final lines = widget.text
        .split(RegExp(r'[\r\n]+'))
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 10,
      children: [
        SectionHeader(
          title: 'نص الإيصال المقروء',
          action: lines.length > 3
              ? (_all
                    ? tr('أقل', 'Less')
                    : tr('الكل (${lines.length})', 'All (${lines.length})'))
              : null,
          onTap: () => setState(() => _all = !_all),
        ),
        NasehCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final line in _all ? lines : lines.take(3))
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 5),
                  child: SelectableText(line, style: NasehType.body),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class SmsReviewView extends StatelessWidget {
  const SmsReviewView({
    super.key,
    required this.summary,
    required this.categories,
    required this.onCategory,
    required this.onReview,
  });

  final CaptureSummary summary;
  final List<Category> categories;
  final void Function(CaptureDraft, Category) onCategory;
  final ValueChanged<CaptureDraft> onReview;

  @override
  Widget build(BuildContext context) => CapturePage(
    title: 'اتسجلت لوحدها',
    children: [
      const CaptureNotice(
        'الفحص اختياري. راجع كل رسالة ووافق على العملية قبل تسجيلها.',
      ),
      SectionHeader(
        title: tr(
          'محتاجة مراجعة · ${summary.pending.length}',
          '${summary.pending.length} to review',
        ),
      ),
      if (summary.pending.isEmpty)
        NasehText('مفيش عمليات محتاجة مراجعة.', style: NasehType.body),
      for (final draft in summary.pending)
        Material(
          color: NasehPalette.of(context).surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: Color(0xfff59e0b)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 10,
              children: [
                CaptureRow(draft: draft, onTap: () => onReview(draft)),
                Text(
                  draft.income ? tr('دخل', 'Income') : tr('مصروف', 'Expense'),
                  style: NasehType.caption.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
                NasehText('دي كانت إيه؟', style: NasehType.caption),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final category
                        in categories
                            .where(
                              (c) =>
                                  !c.archived &&
                                  c.kind ==
                                      (draft.income
                                          ? CategoryKind.income
                                          : CategoryKind.expense),
                            )
                            .take(4))
                      NasehChip(
                        label: category.ref.name,
                        icon: categoryIcon(category.ref.icon),
                        selected: false,
                        onTap: () => onCategory(draft, category),
                      ),
                  ],
                ),
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(
                    onPressed: () => onReview(draft),
                    child: const NasehText('راجع العملية'),
                  ),
                ),
              ],
            ),
          ),
        ),
      SectionHeader(
        title: tr(
          'اتسجلت · ${summary.recorded.length}',
          '${summary.recorded.length} recorded',
        ),
      ),
      if (summary.recorded.isNotEmpty)
        NasehCard(
          child: Column(
            children: [
              for (final draft in summary.recorded) CaptureRow(draft: draft),
            ],
          ),
        ),
    ],
  );
}

class StatementCaptureView extends StatelessWidget {
  const StatementCaptureView({
    super.key,
    required this.onUpload,
    this.summary,
    this.onConfirm,
    this.busy = false,
    this.selectedBank,
    this.importBank,
    this.onBankSelected,
  });

  final VoidCallback onUpload;
  final CaptureSummary? summary;
  final VoidCallback? onConfirm;
  final bool busy;
  final String? selectedBank;
  final String? importBank;
  final ValueChanged<String?>? onBankSelected;

  static const banks = ['CIB', 'الأهلي', 'بنك مصر', 'QNB', 'HSBC'];

  @override
  Widget build(BuildContext context) {
    final data = summary;
    return CapturePage(
      title: 'استيراد كشف حساب',
      footer: data == null
          ? null
          : NasehButton(
              label: 'راجع العمليات الجديدة',
              icon: Lucide.check,
              loading: busy,
              onPressed: data.pending.isNotEmpty ? onConfirm : null,
            ),
      children: [
        InkWell(
          onTap: onUpload,
          borderRadius: BorderRadius.circular(20),
          child: CustomPaint(
            painter: const _DashedBorder(),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                spacing: 8,
                children: [
                  const _BadgeIcon(Lucide.upload),
                  NasehText('استورد كشف الحساب', style: NasehType.h3),
                  NasehText(
                    'اختار ملف PDF أو Excel أو CSV، أو الصق CSV',
                    style: NasehType.caption,
                  ),
                ],
              ),
            ),
          ),
        ),
        NasehText('البنك (اختياري)', style: NasehType.captionMedium),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            for (final bank in banks)
              NasehChip(
                label: bank,
                selected: selectedBank == bank,
                onTap: () =>
                    onBankSelected?.call(selectedBank == bank ? null : bank),
              ),
          ],
        ),
        NasehText(
          'اختار أعمدة البيانات عند الاستيراد لكل البنوك.',
          style: NasehType.caption.copyWith(
            color: NasehPalette.of(context).muted,
          ),
        ),
        if (data != null) ...[
          NasehCard(
            child: Text(
              importBank == null
                  ? tr('نتيجة استيراد الكشف', 'Statement import result')
                  : tr(
                      'نتيجة استيراد الكشف · $importBank',
                      'Statement import result · $importBank',
                    ),
              style: NasehType.bodyStrong,
            ),
          ),
          Row(
            spacing: 8,
            children: [
              for (final (label, count) in [
                ('اتقرت', data.read),
                ('مكررة', data.duplicates),
                ('جديدة', data.fresh),
              ])
                Expanded(
                  child: NasehCard(
                    child: Column(
                      children: [
                        NasehText(label, style: NasehType.caption),
                        Text('$count', style: NasehType.h3),
                      ],
                    ),
                  ),
                ),
            ],
          ),
          NasehText(
            'العمليات المكررة مش هتتضاف تاني. راجع كل عملية جديدة من قائمة المراجعة.',
            style: NasehType.caption,
          ),
          for (final draft in data.pending)
            NasehCard(child: CaptureRow(draft: draft)),
        ] else
          const CaptureNotice(
            'الملفات بتتراجع قبل إرسالها. تقدر تلصق CSV كمان.',
          ),
      ],
    );
  }
}

class _DashedBorder extends CustomPainter {
  const _DashedBorder();

  @override
  void paint(Canvas canvas, Size size) {
    final rect = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(20),
    );
    final path = Path()..addRRect(rect);
    final paint = Paint()
      ..color = NasehColors.brand500
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    for (final metric in path.computeMetrics()) {
      for (double offset = 0; offset < metric.length; offset += 10) {
        canvas.drawPath(metric.extractPath(offset, offset + 5), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorder oldDelegate) => false;
}
