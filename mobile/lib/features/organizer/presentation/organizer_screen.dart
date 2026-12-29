import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../data/organizer_repository.dart';
import 'organizer_form.dart';
import 'organizer_labels.dart';
import 'organizer_reminder.dart';

class OrganizerScreen extends ConsumerStatefulWidget {
  const OrganizerScreen({super.key, this.clock = DateTime.now});

  final DateTime Function() clock;

  @override
  ConsumerState<OrganizerScreen> createState() => _OrganizerScreenState();
}

class _OrganizerScreenState extends ConsumerState<OrganizerScreen> {
  OrganizerKind _kind = OrganizerKind.task;
  final _busy = <String>{};

  Future<void> _perform(
    OrganizerItem item,
    Future<void> Function(OrganizerRepository repo) action, {
    bool reservation = false,
    bool reserving = false,
  }) async {
    if (!_busy.add(item.id)) return;
    setState(() {});
    try {
      await action(ref.read(organizerRepositoryProvider));
      if (mounted) {
        ref.invalidate(organizerItemsProvider);
        if (reservation) {
          ref
            ..invalidate(dashboardProvider)
            ..invalidate(planProvider);
        }
      }
    } on ApiException catch (error) {
      if (mounted) {
        final message = reserving && error.code == 'CONFLICT'
            ? tr(
                'المبلغ المتاح في الخطة مش كفاية للحجز.',
                'There is not enough available in your plan to reserve this amount.',
              )
            : reserving && error.code == 'VALIDATION_FAILED'
            ? tr(
                'الحجز متاح لموعد في الفترة الحالية بمبلغ بعملتك.',
                'You can reserve an amount in your currency for an appointment in the current period.',
              )
            : error.message;
        ScaffoldMessenger.of(context)
          ..clearSnackBars()
          ..showSnackBar(SnackBar(content: Text(message)));
      }
    } finally {
      if (mounted) setState(() => _busy.remove(item.id));
    }
  }

  Future<void> _toggle(OrganizerItem item) => _perform(
    item,
    (repo) => repo.update(item.id, {'completed': !item.completed}),
    reservation: item.reserved,
  );

  Future<void> _reserve(OrganizerItem item) async {
    if (_busy.contains(item.id)) return;
    if (!item.reserved && (item.amount == null || item.currency == null)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: NasehText('ضيف مبلغ وعملة للموعد الأول.')),
      );
      return;
    }
    final confirmed = await showNasehConfirm(
      context,
      title: item.reserved
          ? tr('تفك الحجز؟', 'Release this reservation?')
          : tr('تحجز المبلغ؟', 'Reserve this amount?'),
      message: item.reserved
          ? tr(
              'المبلغ هيرجع متاح في الخطة. رصيد حساباتك مش هيتغير.',
              'The amount will be available in your plan again. Your account balances will not change.',
            )
          : tr(
              'هنخصص ${formatMoney(item.amount!, currency: item.currency!)} للموعد في الخطة. الحجز متاح للفترة الحالية بعملتك لو المبلغ المتاح يكفي. مفيش حركة من حساباتك.',
              'We will reserve ${formatMoney(item.amount!, currency: item.currency!)} for this appointment in your plan. This period supports reservations in your currency if enough is available. Your accounts will not change.',
            ),
      confirmLabel: item.reserved
          ? tr('فك الحجز', 'Release reservation')
          : tr('احجز المبلغ', 'Reserve amount'),
      destructive: false,
    );
    if (!mounted || !confirmed) return;
    await _perform(
      item,
      (repo) => repo.reserve(item.id, !item.reserved),
      reservation: true,
      reserving: !item.reserved,
    );
  }

  Future<void> _remind(OrganizerItem item) async {
    if (_busy.contains(item.id) || item.dueAt == null) return;
    final choice = await chooseOrganizerReminder(context, item, widget.clock);
    if (!mounted || choice == null) return;
    await _perform(item, (repo) => repo.reminder(item.id, choice.time));
  }

  @override
  Widget build(BuildContext context) {
    final items = ref.watch(organizerItemsProvider);
    final now = widget.clock();
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(organizerItemsProvider);
                await ref
                    .read(organizerItemsProvider.future)
                    .then<void>((_) {}, onError: (Object _) {});
              },
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(20, 4, 20, 120),
                children: [
                  PageHeader(
                    title: 'مهامك ومواعيدك',
                    actions: [
                      NasehIconButton(
                        icon: Lucide.plus,
                        tooltip: 'إضافة',
                        style: NasehIconStyle.ink,
                        onPressed: () =>
                            showOrganizerForm(context, kind: _kind),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  NasehSegments(
                    options: {
                      for (final kind in OrganizerKind.values)
                        kind: kind.plural,
                    },
                    selected: _kind,
                    onSelected: (kind) => setState(() => _kind = kind),
                  ),
                  const SizedBox(height: 14),
                  if (items.value case final data?)
                    ..._content(data, now)
                  else
                    AsyncBody(
                      error: items.hasError ? errorMessage(items.error!) : null,
                      onRetry: () => ref.invalidate(organizerItemsProvider),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _content(List<OrganizerItem> items, DateTime now) {
    final appointments =
        items.where((i) => i.kind == OrganizerKind.appointment).toList()
          ..sort(_compareDue);
    final upcoming = appointments
        .where((i) => !i.completed && i.dueAt != null)
        .firstOrNull;
    final tasks = items.where((i) => i.kind == OrganizerKind.task).toList()
      ..sort(_compareDue);
    final today = tasks
        .where(
          (i) => i.completed || i.dueAt == null || !isLaterDay(i.dueAt!, now),
        )
        .toList();
    final later = tasks
        .where(
          (i) => !i.completed && i.dueAt != null && isLaterDay(i.dueAt!, now),
        )
        .toList();
    return [
      if (upcoming != null) ...[
        _AppointmentCard(
          item: upcoming,
          now: now,
          onEdit: () => showOrganizerForm(context, editing: upcoming),
          onReserve: _busy.contains(upcoming.id)
              ? null
              : () => _reserve(upcoming),
          onRemind: _busy.contains(upcoming.id)
              ? null
              : () => _remind(upcoming),
        ),
        const SizedBox(height: 14),
      ],
      if (_kind == OrganizerKind.task) ...[
        if (today.isNotEmpty) ...[
          SectionHeader(
            title: 'مهام النهارده',
            action: tr(
              '${formatCount(today.where((i) => i.completed).length)} من ${formatCount(today.length)}',
              '${formatCount(today.where((i) => i.completed).length)} of ${formatCount(today.length)}',
            ),
          ),
          const SizedBox(height: 10),
          _ItemPanel(items: today, now: now, busy: _busy, onToggle: _toggle),
          const SizedBox(height: 14),
        ],
        if (later.isNotEmpty) ...[
          const SectionHeader(title: 'مهام جاية'),
          const SizedBox(height: 10),
          _ItemPanel(items: later, now: now, busy: _busy, onToggle: _toggle),
        ],
        if (tasks.isEmpty) _empty(),
      ] else ...[
        if (appointments.where((i) => i != upcoming).isNotEmpty) ...[
          const SectionHeader(title: 'باقي المواعيد'),
          const SizedBox(height: 10),
          _ItemPanel(
            items: appointments.where((i) => i != upcoming).toList(),
            now: now,
            busy: _busy,
            onToggle: _toggle,
          ),
        ],
        if (appointments.isEmpty) _empty(),
      ],
    ];
  }

  Widget _empty() => EmptyState(
    icon: _kind == OrganizerKind.task ? Lucide.check : Lucide.calendar,
    title: _kind == OrganizerKind.task
        ? tr('مفيش مهام لسه', 'No tasks yet')
        : tr('مفيش مواعيد لسه', 'No appointments yet'),
    body: tr(
      'ضيف ${_kind.singular} عشان تتابعه من هنا.',
      'Add your first ${_kind.singular} to follow it here.',
    ),
    action: NasehButton(
      label: 'إضافة',
      icon: Lucide.plus,
      onPressed: () => showOrganizerForm(context, kind: _kind),
    ),
  );
}

int _compareDue(OrganizerItem a, OrganizerItem b) {
  if (a.completed != b.completed) return a.completed ? 1 : -1;
  if (a.dueAt == null) return b.dueAt == null ? 0 : 1;
  if (b.dueAt == null) return -1;
  return a.dueAt!.compareTo(b.dueAt!);
}

class _ItemPanel extends StatelessWidget {
  const _ItemPanel({
    required this.items,
    required this.now,
    required this.busy,
    required this.onToggle,
  });

  final List<OrganizerItem> items;
  final DateTime now;
  final Set<String> busy;
  final ValueChanged<OrganizerItem> onToggle;

  @override
  Widget build(BuildContext context) => NasehCard(
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
    child: Column(
      children: [
        for (final item in items)
          InkWell(
            onTap: () => showOrganizerForm(context, editing: item),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Row(
                spacing: 12,
                children: [
                  Semantics(
                    label: tr('إنجاز ${item.title}', 'Complete ${item.title}'),
                    checked: item.completed,
                    child: InkWell(
                      key: ValueKey('complete-${item.id}'),
                      onTap: busy.contains(item.id)
                          ? null
                          : () => onToggle(item),
                      child: Container(
                        width: 24,
                        height: 24,
                        decoration: BoxDecoration(
                          color: item.completed
                              ? NasehColors.brand500
                              : Colors.transparent,
                          border: Border.all(
                            color: item.completed
                                ? NasehColors.brand500
                                : NasehPalette.of(context).line,
                            width: 2,
                          ),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: item.completed
                            ? const Center(
                                child: LucideIcon(
                                  Lucide.check,
                                  size: 14,
                                  color: Colors.white,
                                ),
                              )
                            : null,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.title,
                          style: NasehType.bodyStrong.copyWith(
                            color: item.completed
                                ? NasehPalette.of(context).subtle
                                : NasehPalette.of(context).ink,
                            decoration: item.completed
                                ? TextDecoration.lineThrough
                                : null,
                          ),
                        ),
                        Text(
                          organizerSubtitle(item, now),
                          style: NasehType.caption.copyWith(
                            color: NasehPalette.of(context).muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  _PriorityBadge(item: item),
                ],
              ),
            ),
          ),
      ],
    ),
  );
}

class _PriorityBadge extends StatelessWidget {
  const _PriorityBadge({required this.item});
  final OrganizerItem item;

  @override
  Widget build(BuildContext context) {
    final (label, background, color) = item.completed
        ? (
            'خلصت',
            context.tone(NasehColors.brand50),
            context.tone(NasehColors.brand600),
          )
        : item.priority == OrganizerPriority.important
        ? (
            'مهم',
            context.tone(NasehColors.warning50),
            context.textTone(NasehColors.warning500),
          )
        : (
            'عادي',
            NasehPalette.of(context).soft,
            NasehPalette.of(context).muted,
          );
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: NasehText(label, style: NasehType.micro.copyWith(color: color)),
    );
  }
}

class _AppointmentCard extends StatelessWidget {
  const _AppointmentCard({
    required this.item,
    required this.now,
    required this.onEdit,
    required this.onReserve,
    required this.onRemind,
  });
  final OrganizerItem item;
  final DateTime now;
  final VoidCallback onEdit;
  final VoidCallback? onReserve;
  final VoidCallback? onRemind;

  @override
  Widget build(BuildContext context) => NasehCard(
    color: NasehPalette.of(context).deep,
    radius: NasehShape.dialog,
    bordered: false,
    padding: const EdgeInsets.all(18),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          spacing: 8,
          children: [
            const LucideIcon(
              Lucide.clock,
              size: 18,
              color: NasehColors.brand400,
            ),
            Expanded(
              child: Text(
                tr(
                  'الميعاد الجاي · ${organizerDate(item.dueAt!, now, withTime: true)}',
                  'Next · ${organizerDate(item.dueAt!, now, withTime: true)}',
                ),
                style: NasehType.captionMedium.copyWith(
                  color: NasehColors.brand400,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        InkWell(
          onTap: onEdit,
          child: Text(
            item.title,
            style: NasehType.h2.copyWith(color: Colors.white),
          ),
        ),
        if (item.amount != null) ...[
          const SizedBox(height: 8),
          Text(
            tr(
              'رسوم متوقعة ${formatMoney(item.amount!, currency: item.currency ?? 'EGP')}',
              'Expected cost ${formatMoney(item.amount!, currency: item.currency ?? 'EGP')}',
            ),
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).onDeep,
            ),
          ),
        ],
        if (item.remindAt != null) ...[
          const SizedBox(height: 4),
          Text(
            tr(
              'التذكير · ${organizerDate(item.remindAt!, now, withTime: true)}',
              'Reminder · ${organizerDate(item.remindAt!, now, withTime: true)}',
            ),
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).onDeep,
            ),
          ),
        ],
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            NasehButton(
              label: item.reserved
                  ? tr('فك الحجز', 'Release reservation')
                  : tr('احجز المبلغ', 'Reserve amount'),
              icon: Lucide.wallet,
              variant: NasehButtonVariant.brand,
              size: NasehButtonSize.small,
              expand: false,
              onPressed: onReserve,
            ),
            NasehButton(
              label: 'فكرني',
              variant: NasehButtonVariant.secondary,
              size: NasehButtonSize.small,
              expand: false,
              onPressed: onRemind,
            ),
          ],
        ),
      ],
    ),
  );
}
