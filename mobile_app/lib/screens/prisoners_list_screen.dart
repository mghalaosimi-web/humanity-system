import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_prisoner_screen.dart';

class PrisonersListScreen extends StatefulWidget {
  const PrisonersListScreen({super.key});

  @override
  State<PrisonersListScreen> createState() => _PrisonersListScreenState();
}

class _PrisonersListScreenState extends State<PrisonersListScreen> {
  List<dynamic> _prisoners = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchPrisoners();
  }

  Future<void> _fetchPrisoners() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await ApiService().dio.get('/prisoners');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _prisoners = data;
            } else if (data is Map && data.containsKey('prisoners')) {
               _prisoners = data['prisoners'];
            } else if (data is Map && data.containsKey('data')) {
               _prisoners = data['data'];
            } else {
               _prisoners = [];
            }
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      String errorMessage = 'تعذر تحميل البيانات';
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        errorMessage = 'الجلسة غير صالحة أو لا توجد صلاحية';
      }
      if (mounted) {
        setState(() {
          _error = errorMessage;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'تعذر تحميل البيانات';
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'إدارة السجناء'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final result = await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const AddPrisonerScreen()),
          );
          if (result == true) _fetchPrisoners();
        }, // Navigate to Add Prisoner
        backgroundColor: const Color(0xFF00D4FF),
        icon: const Icon(Icons.person_add, color: Colors.white),
        label: const Text('إضافة سجين', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchPrisoners)
              : _prisoners.isEmpty
                  ? const PremiumEmptyState(
                      title: 'لا يوجد سجناء مسجلين',
                      icon: Icons.people_alt_outlined,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchPrisoners,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16).copyWith(bottom: 100),
                        itemCount: _prisoners.length,
                        itemBuilder: (context, index) {
                          final p = _prisoners[index];
                          final isReferred = p['referredToSanaa'] ?? false;
                          
                          return PremiumListCard(
                            title: p['name'] ?? 'بدون اسم',
                            subtitle: 'السجن: ${p['prisonName'] ?? '-'} | المستشفى: ${p['hospital'] ?? '-'}',
                            statusText: isReferred ? 'محول لصنعاء' : 'محلي',
                            statusColor: isReferred ? Colors.amber : const Color(0xFF00D4FF),
                            icon: Icons.person,
                            iconColor: const Color(0xFF00D4FF),
                            onTap: () {}, // Navigate to details
                          );
                        },
                      ),
                    ),
    );
  }
}
