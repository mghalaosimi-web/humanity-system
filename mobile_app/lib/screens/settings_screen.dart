import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_error_state.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  Map<String, dynamic>? _settings;
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() => _isLoading = true);
    try {
      final response = await ApiService().dio.get('/system-settings');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _settings = response.data;
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل الإعدادات');
    } catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل الإعدادات');
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'إعدادات النظام'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
              : _settings == null
                  ? const Center(child: Text('لا توجد بيانات', style: TextStyle(color: Colors.white)))
                  : ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        Container(
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: const Color(0xFF111C2E),
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: Colors.white.withOpacity(0.05)),
                          ),
                          child: Column(
                            children: [
                              const Icon(Icons.business, size: 64, color: Color(0xFFF59E0B)),
                              const SizedBox(height: 16),
                              Text(_settings!['systemName'] ?? 'نظام المؤسسة', style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.bold)),
                              Text(_settings!['organizationName'] ?? '', style: const TextStyle(color: Colors.white54, fontSize: 14)),
                              const Divider(color: Colors.white10, height: 32),
                              ListTile(
                                leading: const Icon(Icons.person, color: Color(0xFF10B981)),
                                title: const Text('المدير العام', style: TextStyle(color: Colors.white54)),
                                subtitle: Text(_settings!['managerName'] ?? '', style: const TextStyle(color: Colors.white)),
                              ),
                              ListTile(
                                leading: const Icon(Icons.local_hospital, color: Color(0xFF00D4FF)),
                                title: const Text('المستشفى الرئيسي', style: TextStyle(color: Colors.white54)),
                                subtitle: Text(_settings!['mainHospital'] ?? '', style: const TextStyle(color: Colors.white)),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
    );
  }
}
