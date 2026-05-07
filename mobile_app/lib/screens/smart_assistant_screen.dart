import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_scaffold.dart';
import '../core/navigation/app_navigation.dart';
import '../services/api_service.dart';
import '../utils/permissions.dart';
import '../utils/text_utils.dart';

class SmartAssistantScreen extends StatefulWidget {
  const SmartAssistantScreen({super.key});

  @override
  State<SmartAssistantScreen> createState() => _SmartAssistantScreenState();
}

class _SmartAssistantScreenState extends State<SmartAssistantScreen> {
  final TextEditingController _questionController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final List<Map<String, dynamic>> _history = [];
  bool _isLoading = false;

  bool get _canRead =>
      Permissions.canAccessSection(ApiService().currentUser, 'ai');

  Future<void> _askAssistant([String? overrideQuestion]) async {
    if (!_canRead) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(Permissions.deniedMessage('المساعد الذكي'))),
      );
      return;
    }

    final question = (overrideQuestion ?? _questionController.text).trim();
    if (question.isEmpty) {
      return;
    }

    setState(() {
      _isLoading = true;
      _questionController.clear();
    });

    try {
      final response = await ApiService().askAssistant(question);
      if (!mounted) {
        return;
      }
      setState(() {
        _history.add({'question': question, 'answer': response});
        _isLoading = false;
      });
      _scrollToBottom();
    } catch (_) {
      if (!mounted) {
        return;
      }
      setState(() {
        _history.add({
          'question': question,
          'answer': {
            'summary': 'تعذر الوصول إلى المساعد الذكي الآن.',
            'numbers': <dynamic>[],
            'details': 'حاول مرة أخرى بعد قليل.',
            'warnings': <dynamic>['تعذر تنفيذ الطلب الحالي.'],
            'relatedLinks': <dynamic>[],
          },
        });
        _isLoading = false;
      });
      _scrollToBottom();
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _openRelatedLink(Map<String, dynamic> link) async {
    final actionUrl = asText(link['url'], fallback: '');
    final opened = await openActionUrl(context, actionUrl);
    if (!opened && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('لا يوجد مسار مدعوم لهذا الرابط داخل التطبيق.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'المساعد الذكي'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFF111C2E),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                    color: const Color(0xFFF5B942).withValues(alpha: 0.2)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.auto_awesome_rounded,
                          color: Color(0xFFF5B942)),
                      SizedBox(width: 8),
                      Text(
                        'اسأل عن المرضى أو الحالات أو المالية',
                        style: TextStyle(
                            color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _suggestionChip('ملخص المرضى'),
                      _suggestionChip('الحالات الحرجة'),
                      _suggestionChip('الاعتمادات المفتوحة'),
                      _suggestionChip('الصيدلية اليوم'),
                    ],
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: _history.isEmpty && !_isLoading
                ? const PremiumEmptyState(
                    title: 'ابدأ أول استعلام مع المساعد.',
                    icon: Icons.auto_awesome_outlined,
                  )
                : ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                    itemCount: _history.length + (_isLoading ? 1 : 0),
                    itemBuilder: (context, index) {
                      if (_isLoading && index == _history.length) {
                        return Container(
                          margin: const EdgeInsets.only(top: 8),
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: const Color(0xFF111C2E),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: const Text(
                            'جارٍ تحليل السؤال...',
                            style: TextStyle(
                                color: Colors.white70,
                                fontWeight: FontWeight.bold),
                          ),
                        );
                      }

                      final entry = _history[index];
                      final answer =
                          Map<String, dynamic>.from(entry['answer'] as Map);
                      final numbers = answer['numbers'] is List
                          ? List<dynamic>.from(answer['numbers'] as List)
                          : const <dynamic>[];
                      final warnings = answer['warnings'] is List
                          ? List<dynamic>.from(answer['warnings'] as List)
                          : const <dynamic>[];
                      final relatedLinks = answer['relatedLinks'] is List
                          ? List<dynamic>.from(answer['relatedLinks'] as List)
                          : const <dynamic>[];

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Align(
                            alignment: Alignment.centerRight,
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 16, vertical: 12),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF5B942),
                                borderRadius: BorderRadius.circular(18),
                              ),
                              child: Text(
                                asText(entry['question'], fallback: ''),
                                style: const TextStyle(
                                    color: Colors.black,
                                    fontWeight: FontWeight.bold),
                              ),
                            ),
                          ),
                          Container(
                            margin: const EdgeInsets.only(bottom: 16),
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: const Color(0xFF111C2E),
                              borderRadius: BorderRadius.circular(22),
                              border: Border.all(
                                  color: Colors.white.withValues(alpha: 0.05)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  asText(answer['summary'], fallback: ''),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.bold,
                                    height: 1.5,
                                  ),
                                ),
                                if (numbers.isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  Wrap(
                                    spacing: 10,
                                    runSpacing: 10,
                                    children: numbers.map((item) {
                                      final metric = Map<String, dynamic>.from(
                                          item as Map);
                                      return Container(
                                        width: 150,
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF0F172A),
                                          borderRadius:
                                              BorderRadius.circular(16),
                                        ),
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              asText(metric['label'],
                                                  fallback: ''),
                                              style: const TextStyle(
                                                  color: Colors.white54,
                                                  fontSize: 12),
                                            ),
                                            const SizedBox(height: 6),
                                            Text(
                                              asText(metric['value'],
                                                  fallback: '0'),
                                              style: const TextStyle(
                                                color: Color(0xFF10B981),
                                                fontWeight: FontWeight.bold,
                                                fontSize: 20,
                                              ),
                                            ),
                                          ],
                                        ),
                                      );
                                    }).toList(),
                                  ),
                                ],
                                if (asText(answer['details'], fallback: '')
                                    .isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  Text(
                                    asText(answer['details'], fallback: ''),
                                    style: const TextStyle(
                                        color: Colors.white70, height: 1.6),
                                  ),
                                ],
                                if (warnings.isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  ...warnings.map(
                                    (warning) => Container(
                                      width: double.infinity,
                                      margin: const EdgeInsets.only(bottom: 8),
                                      padding: const EdgeInsets.all(12),
                                      decoration: BoxDecoration(
                                        color: Colors.redAccent
                                            .withValues(alpha: 0.12),
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                      child: Text(
                                        asText(warning, fallback: ''),
                                        style: const TextStyle(
                                            color: Colors.redAccent,
                                            fontWeight: FontWeight.bold),
                                      ),
                                    ),
                                  ),
                                ],
                                if (relatedLinks.isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  Wrap(
                                    spacing: 8,
                                    runSpacing: 8,
                                    children: relatedLinks.map((item) {
                                      final link = Map<String, dynamic>.from(
                                          item as Map);
                                      return OutlinedButton(
                                        onPressed: () => _openRelatedLink(link),
                                        child: Text(asText(link['title'],
                                            fallback: 'فتح الرابط')),
                                      );
                                    }).toList(),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      );
                    },
                  ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            decoration: const BoxDecoration(
              color: Color(0xFF111C2E),
              border: Border(top: BorderSide(color: Colors.white12)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _questionController,
                    style: const TextStyle(color: Colors.white),
                    onSubmitted: (_) => _askAssistant(),
                    decoration: InputDecoration(
                      hintText: 'اكتب سؤالك هنا...',
                      hintStyle: const TextStyle(color: Colors.white38),
                      filled: true,
                      fillColor: const Color(0xFF0F172A),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(16),
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                FloatingActionButton.small(
                  heroTag: null,
                  backgroundColor: const Color(0xFFF5B942),
                  onPressed: _isLoading ? null : _askAssistant,
                  child: _isLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                              strokeWidth: 2, color: Colors.black),
                        )
                      : const Icon(Icons.send_rounded, color: Colors.black),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _suggestionChip(String text) {
    return ActionChip(
      backgroundColor: const Color(0xFF0F172A),
      label: Text(text, style: const TextStyle(color: Colors.white70)),
      onPressed: _isLoading ? null : () => _askAssistant(text),
    );
  }

  @override
  void dispose() {
    _questionController.dispose();
    _scrollController.dispose();
    super.dispose();
  }
}
