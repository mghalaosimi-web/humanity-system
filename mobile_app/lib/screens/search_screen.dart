import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../core/navigation/app_navigation.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';

class SearchScreen extends StatefulWidget {
  final String initialQuery;

  const SearchScreen({super.key, this.initialQuery = ''});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final TextEditingController _searchController = TextEditingController();
  Map<String, dynamic> _results = <String, dynamic>{};
  bool _isLoading = false;
  String? _error;
  bool _hasSearched = false;

  @override
  void initState() {
    super.initState();
    _searchController.text = widget.initialQuery;
    if (widget.initialQuery.trim().isNotEmpty) {
      _search();
    }
  }

  Future<void> _search() async {
    final query = _searchController.text.trim();
    if (query.isEmpty) {
      setState(() {
        _results = <String, dynamic>{};
        _hasSearched = false;
        _error = null;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
      _hasSearched = true;
    });

    try {
      final results = await ApiService().globalSearch(query, limit: 8);
      if (!mounted) {
        return;
      }
      setState(() {
        _results = results;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _error = 'تعذر تنفيذ البحث.';
        _isLoading = false;
      });
    }
  }

  List<dynamic> get _allResults {
    final all = _results['all'];
    return all is List ? all : const <dynamic>[];
  }

  Future<void> _openResult(Map<String, dynamic> result) async {
    final actionUrl = asText(result['actionUrl'], fallback: '');
    final opened = await openActionUrl(context, actionUrl);
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('لا يوجد مسار مدعوم لهذه النتيجة داخل التطبيق.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'البحث العام'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    style: const TextStyle(color: Colors.white),
                    onSubmitted: (_) => _search(),
                    decoration: InputDecoration(
                      hintText: 'ابحث عن مريض أو حالة أو اعتماد أو دواء...',
                      hintStyle: const TextStyle(color: Colors.white38),
                      prefixIcon:
                          const Icon(Icons.search, color: Color(0xFF10B981)),
                      filled: true,
                      fillColor: const Color(0xFF111C2E),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                ElevatedButton(
                  onPressed: _isLoading ? null : _search,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF10B981),
                    foregroundColor: Colors.black,
                    minimumSize: const Size(92, 54),
                    shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16)),
                  ),
                  child: _isLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.black),
                        )
                      : const Text('بحث'),
                ),
              ],
            ),
          ),
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(subtitle: _error!, onRetry: _search)
                    : !_hasSearched
                        ? const PremiumEmptyState(
                            title: 'ابدأ بكتابة كلمة البحث.',
                            icon: Icons.manage_search_rounded,
                          )
                        : _allResults.isEmpty
                            ? const PremiumEmptyState(
                                title: 'لا توجد نتائج مطابقة.',
                                icon: Icons.search_off_rounded,
                              )
                            : RefreshIndicator(
                                color: const Color(0xFF10B981),
                                backgroundColor: const Color(0xFF111C2E),
                                onRefresh: _search,
                                child: ListView(
                                  padding:
                                      const EdgeInsets.fromLTRB(16, 0, 16, 32),
                                  children: _buildSections(),
                                ),
                              ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildSections() {
    final sections = <String, String>{
      'patients': 'المرضى',
      'cases': 'الحالات',
      'finance': 'المالية',
      'pharmacy': 'الصيدلية',
      'services': 'الخدمات',
    };

    final widgets = <Widget>[];
    for (final entry in sections.entries) {
      final items = _results[entry.key];
      if (items is! List || items.isEmpty) {
        continue;
      }

      widgets.add(
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: Text(
            entry.value,
            style: const TextStyle(
                color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
          ),
        ),
      );

      widgets.addAll(
        items.map((item) {
          final result = Map<String, dynamic>.from(item as Map);
          return PremiumListCard(
            title: asText(result['title'], fallback: 'نتيجة'),
            subtitle: asText(result['description'], fallback: ''),
            icon: _iconForType(asText(result['type'], fallback: '')),
            iconColor: _colorForType(asText(result['type'], fallback: '')),
            statusText: _labelForType(asText(result['type'], fallback: '')),
            statusColor: _colorForType(asText(result['type'], fallback: '')),
            onTap: () => _openResult(result),
          );
        }).toList(),
      );
      widgets.add(const SizedBox(height: 14));
    }

    return widgets;
  }

  IconData _iconForType(String type) {
    switch (type) {
      case 'patient':
        return Icons.personal_injury_outlined;
      case 'case':
        return Icons.folder_shared_outlined;
      case 'finance':
        return Icons.account_balance_wallet_outlined;
      case 'pharmacy':
        return Icons.medication_outlined;
      default:
        return Icons.search_rounded;
    }
  }

  Color _colorForType(String type) {
    switch (type) {
      case 'patient':
        return const Color(0xFF2DD4BF);
      case 'case':
        return const Color(0xFFF59E0B);
      case 'finance':
        return const Color(0xFFFBBF24);
      case 'pharmacy':
        return const Color(0xFFF472B6);
      default:
        return const Color(0xFF10B981);
    }
  }

  String _labelForType(String type) {
    switch (type) {
      case 'patient':
        return 'مريض';
      case 'case':
        return 'حالة';
      case 'finance':
        return 'مالي';
      case 'pharmacy':
        return 'صيدلية';
      default:
        return 'نتيجة';
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}
