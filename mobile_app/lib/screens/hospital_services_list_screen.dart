import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_hospital_service_screen.dart';

class HospitalServicesListScreen extends StatefulWidget {
  const HospitalServicesListScreen({super.key});

  @override
  State<HospitalServicesListScreen> createState() => _HospitalServicesListScreenState();
}

class _HospitalServicesListScreenState extends State<HospitalServicesListScreen> {
  List<dynamic> _services = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchServices();
  }

  Future<void> _fetchServices() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await ApiService().dio.get('/hospital-services');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
              _services = data;
            } else if (data is Map && data.containsKey('data')) {
              _services = data['data'];
            } else {
              _services = [];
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
      appBar: const PremiumAppHeader(title: 'الخدمات الطبية'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final result = await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const AddHospitalServiceScreen()),
          );
          if (result == true) _fetchServices();
        },
        backgroundColor: const Color(0xFF10B981),
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('إضافة خدمة', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchServices)
              : _services.isEmpty
                  ? const PremiumEmptyState(
                      title: 'لا توجد خدمات طبية مسجلة حالياً',
                      icon: Icons.local_hospital_outlined,
                    )
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchServices,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16).copyWith(bottom: 100),
                        itemCount: _services.length,
                        itemBuilder: (context, index) {
                          final s = _services[index];
                          final isActive = s['isActive'] ?? true;
                          
                          return PremiumListCard(
                            title: s['name'] ?? 'بدون اسم',
                            subtitle: 'القسم: ${s['department'] ?? ''} | السعر: ${s['basePrice'] ?? 0} ريال',
                            statusText: isActive ? 'نشط' : 'معطل',
                            statusColor: isActive ? const Color(0xFF10B981) : Colors.redAccent,
                            icon: Icons.medical_services,
                            iconColor: const Color(0xFF10B981),
                          );
                        },
                      ),
                    ),
    );
  }
}
