import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/data/finance_repository.dart';
import '../data/draft_catalog.dart';
import '../data/transaction_drafts.dart';
import 'draft_editor.dart';

class DraftsScreen extends ConsumerStatefulWidget {
  const DraftsScreen({super.key});
  @override
  ConsumerState<DraftsScreen> createState() => _DraftsScreenState();
}

class _DraftsScreenState extends ConsumerState<DraftsScreen> {
  late Future<List<TransactionDraft>> _drafts;
  bool _busy = false;
  String get _userId => ref.read(meProvider).user.id;
  String _text(String ar, String en) =>
      Localizations.localeOf(context).languageCode == 'en' ? en : ar;

  @override
  void initState() {
    super.initState();
    _drafts = ref.read(transactionDraftStoreProvider).list(_userId);
  }

  bool _current(String id) {
    final session = ref.read(sessionProvider).value;
    return session is SignedIn && session.me.user.id == id;
  }

  void _reload() => setState(() {
    _drafts = ref.read(transactionDraftStoreProvider).list(_userId);
  });

  void _message(String text) =>
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

  Future<void> _refreshCatalog() async {
    final id = _userId;
    setState(() => _busy = true);
    try {
      await refreshDraftCatalog(
        userId: id,
        finance: ref.read(financeRepositoryProvider),
        store: ref.read(transactionDraftStoreProvider),
        isCurrent: () => mounted && _current(id),
      );
      if (mounted) {
        _message(
          _text(
            'اتحدّثت الحسابات والفئات.',
            'Accounts and categories updated.',
          ),
        );
      }
    } on Object {
      if (mounted) {
        _message(
          _text(
            'تعذّر تحديث الحسابات والفئات.',
            'Could not refresh accounts and categories.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _newDraft() async {
    final id = _userId;
    try {
      final raw = await ref.read(transactionDraftStoreProvider).catalog(id);
      if (!mounted || !_current(id)) return;
      if (raw == null) {
        _message(
          _text(
            'حدّث الحسابات والفئات وأنت متصل الأول.',
            'Refresh accounts and categories while online first.',
          ),
        );
        return;
      }
      final catalog = DraftCatalog.fromJson(raw);
      if (catalog.accounts.isEmpty || catalog.categories.isEmpty) {
        _message(
          _text('أضف حسابًا وفئة أولًا.', 'Add an account and category first.'),
        );
        return;
      }
      final saved = await Navigator.of(context).push<bool>(
        MaterialPageRoute(
          builder: (_) => DraftEditor(userId: id, catalog: catalog),
        ),
      );
      if (mounted && saved == true && _current(id)) _reload();
    } on Object {
      if (mounted) {
        _message(_text('تعذّر فتح المسودة.', 'Could not open the draft.'));
      }
    }
  }

  Future<void> _review(TransactionDraft draft) async {
    final id = _userId;
    final choice = await showDialog<String>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: SizedBox(
          width: double.infinity,
          child: Text(
            _text('راجع المسودة', 'Review draft'),
            textAlign: TextAlign.center,
          ),
        ),
        content: SingleChildScrollView(child: Text(draft.summary)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog),
            child: Text(_text('إلغاء', 'Cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, 'delete'),
            child: Text(_text('احذف المسودة', 'Delete draft')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, 'send'),
            child: Text(_text('أكد وأرسل', 'Confirm and send')),
          ),
        ],
      ),
    );
    if (!mounted || choice == null || !_current(id)) return;
    if (choice == 'delete') {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (dialog) => AlertDialog(
          title: SizedBox(
            width: double.infinity,
            child: Text(
              _text('تحذف المسودة؟', 'Delete draft?'),
              textAlign: TextAlign.center,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: Text(_text('إلغاء', 'Cancel')),
            ),
            TextButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(_text('احذف', 'Delete')),
            ),
          ],
        ),
      );
      if (!mounted || confirmed != true || !_current(id)) return;
    }
    setState(() => _busy = true);
    try {
      final store = ref.read(transactionDraftStoreProvider);
      if (choice == 'send') {
        // Read the persisted copy so every retry uses the same ID and body.
        final saved = (await store.list(
          id,
        )).where((item) => item.id == draft.id).firstOrNull;
        if (saved == null || !mounted || !_current(id)) return;
        await ref.read(transactionDraftSyncProvider).send(saved);
        if (!mounted || !_current(id)) return;
        ref.read(financeActionsProvider).refreshFinance();
      }
      await store.remove(id, draft.id);
      if (mounted && _current(id)) _reload();
    } on ApiException catch (error) {
      if (mounted) {
        _message(
          error.status == 409
              ? _text(
                  'المسودة متعارضة أو العملية السابقة اتحذفت. راجعها قبل حذفها.',
                  'This draft conflicts with an earlier submission or its transaction was deleted. Review it before deleting.',
                )
              : _text(
                  'تعذّر الإرسال. المسودة محفوظة للمحاولة تاني.',
                  'Could not send. The draft is saved for retry.',
                ),
        );
      }
    } on Object {
      if (mounted) {
        _message(
          _text(
            'تعذّر إكمال الطلب. المسودة محفوظة.',
            'Could not complete the request. The draft is retained.',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(sessionProvider).value is! SignedIn) {
      return const SizedBox.shrink();
    }
    return Scaffold(
      appBar: NasehAppBar(
        title: _text('مسودات العمليات', 'Transaction drafts'),
      ),
      body: FutureBuilder<List<TransactionDraft>>(
        future: _drafts,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(
              child: Text(
                _text('تعذّر قراءة المسودات.', 'Could not read drafts.'),
              ),
            );
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final drafts = snapshot.data!;
          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              _DraftsHelp(text: _text),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(
                    onPressed: _busy ? null : _newDraft,
                    child: Text(_text('مسودة جديدة', 'New draft')),
                  ),
                  TextButton(
                    onPressed: _busy ? null : _refreshCatalog,
                    child: Text(
                      _text(
                        'حدّث الحسابات والفئات',
                        'Refresh accounts and categories',
                      ),
                    ),
                  ),
                ],
              ),
              for (final draft in drafts)
                ListTile(
                  title: Text(draft.summary.split('\n').first),
                  trailing: Text(_text('راجع', 'Review')),
                  onTap: _busy ? null : () => _review(draft),
                ),
              if (drafts.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 24),
                  child: EmptyState(
                    icon: Lucide.clock,
                    title: _text('مفيش مسودات محفوظة', 'No saved drafts'),
                    body: _text(
                      'أي عملية تسجلها وانت أوفلاين أو لسه ما أكدتهاش بتتحفظ هنا، وبتتبعت لما تتصل بالنت وتأكدها.',
                      'Entries you save while offline, or before confirming them, wait here. They are sent once you are online and confirm them.',
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

/// The short answer to "what is a draft?", at the top of the screen.
class _DraftsHelp extends StatelessWidget {
  const _DraftsHelp({required this.text});

  final String Function(String ar, String en) text;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return NasehCard(
      color: palette.brandSoft,
      bordered: false,
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 10,
        children: [
          LucideIcon(Lucide.info, color: palette.brandInk),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 4,
              children: [
                Text(
                  text('يعني إيه مسودة؟', 'What is a draft?'),
                  style: NasehType.bodyStrong.copyWith(color: palette.ink),
                ),
                Text(
                  text(
                    'المسودة عملية اتحفظت على جهازك وهي أوفلاين أو لسه ما أكدتهاش. بتتسجّل فعليًا لما تتصل بالنت وتراجعها وتأكد إرسالها.',
                    'A draft is an entry saved on your device while offline or before you confirm it. It is posted once you are online, review it and confirm sending.',
                  ),
                  style: NasehType.body.copyWith(color: palette.ink),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
