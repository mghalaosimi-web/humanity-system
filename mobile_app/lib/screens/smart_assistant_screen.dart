import 'package:flutter/material.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_form_field.dart';
import '../components/premium_list_card.dart';
import '../components/premium_button.dart';

class SmartAssistantScreen extends StatefulWidget {
  const SmartAssistantScreen({super.key});

  @override
  State<SmartAssistantScreen> createState() => _SmartAssistantScreenState();
}

class _SmartAssistantScreenState extends State<SmartAssistantScreen> {
  final _searchController = TextEditingController();
  bool _isSearching = false;
  List<Map<String, dynamic>> _results = [];

  void _onSearch(String query) {
    if (query.isEmpty) {
      setState(() => _results = []);
      return;
    }
    
    setState(() => _isSearching = true);
    
    // Simulating AI thinking
    Future.delayed(const Duration(seconds: 1), () {
      if (mounted) {
        setState(() {
          _isSearching = false;
          _results = _generateResults(query);
        });
      }
    });
  }

  List<Map<String, dynamic>> _generateResults(String query) {
    // Basic pattern matching for mock AI experience
    if (query.contains('مال') || query.contains('صرف') || query.contains('فلوس')) {
      return [
        {
          'title': 'أين صُرف المال؟',
          'subtitle': 'تم صرف 80% من الميزانية على الوحدات الطبية والصيدلية هذا الشهر.',
          'icon': Icons.account_balance_wallet,
          'color': Colors.greenAccent
        },
        {
          'title': 'أعلى بند صرف',
          'subtitle': 'الأدوية التخصصية (أدوية السرطان) هي أعلى بند صرف حتى الآن.',
          'icon': Icons.trending_up,
          'color': Colors.redAccent
        }
      ];
    }
    
    if (query.contains('حالة') || query.contains('مريض') || query.contains('سجين')) {
      return [
        {
          'title': 'الحالات الحرجة',
          'subtitle': 'هناك 5 حالات بانتظار تدخل عاجل في مستشفى الجمهوري.',
          'icon': Icons.emergency,
          'color': Colors.orangeAccent
        },
        {
          'title': 'المستفيدين الجدد',
          'subtitle': 'تمت إضافة 12 مستفيداً جديداً خلال الـ 24 ساعة الماضية.',
          'icon': Icons.person_add,
          'color': Colors.blueAccent
        }
      ];
    }

    return [
      {
        'title': 'تحليل عام',
        'subtitle': 'النظام يعمل بشكل مستقر. لا توجد تنبيهات حرجة حالياً بخصوص "$query".',
        'icon': Icons.auto_awesome,
        'color': const Color(0xFFF5B942)
      }
    ];
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المساعد الذكي M.GH.AL'),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [const Color(0xFF1E293B), const Color(0xFF0F172A).withOpacity(0.5)],
                ),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFF5B942).withOpacity(0.3)),
              ),
              child: Column(
                children: [
                  const Icon(Icons.auto_awesome_rounded, color: Color(0xFFF5B942), size: 48),
                  const SizedBox(height: 16),
                  const Text(
                    'كيف يمكنني مساعدتك اليوم؟',
                    style: TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 24),
                  PremiumFormField(
                    controller: _searchController,
                    label: 'اسأل عن أي شيء في النظام...',
                    icon: Icons.search,
                    onChanged: (val) {
                      // Debounce would be better, but simple trigger for now
                    },
                  ),
                  const SizedBox(height: 12),
                  PremiumButton(
                    label: 'تحليل البيانات ذكياً',
                    onPressed: () => _onSearch(_searchController.text),
                    isLoading: _isSearching,
                    color: const Color(0xFFF5B942),
                    icon: Icons.auto_awesome,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),
            const Text(
              'اقتراحات سريعة',
              style: TextStyle(color: Colors.white70, fontSize: 14, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _buildSuggestionChip('أين صُرف المال؟'),
                  _buildSuggestionChip('الحالات الحرجة'),
                  _buildSuggestionChip('الاعتمادات المعلقة'),
                  _buildSuggestionChip('نقص المخزون'),
                ],
              ),
            ),
            const SizedBox(height: 32),
            Expanded(
              child: _isSearching
                  ? const Center(child: CircularProgressIndicator(color: Color(0xFFF5B942)))
                  : _results.isEmpty
                      ? const Center(
                          child: Text(
                            'ابدأ بالسؤال للحصول على تحليل ذكي لبيانات النظام',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: Colors.white30),
                          ),
                        )
                      : ListView.builder(
                          itemCount: _results.length,
                          itemBuilder: (context, index) {
                            final res = _results[index];
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: PremiumListCard(
                                title: res['title'],
                                subtitle: res['subtitle'],
                                icon: res['icon'],
                                iconColor: res['color'],
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSuggestionChip(String text) {
    return Padding(
      padding: const EdgeInsets.only(left: 8),
      child: ActionChip(
        backgroundColor: const Color(0xFF1E293B),
        label: Text(text, style: const TextStyle(color: Colors.white, fontSize: 12)),
        onPressed: () {
          _searchController.text = text;
          _onSearch(text);
        },
      ),
    );
  }
}
