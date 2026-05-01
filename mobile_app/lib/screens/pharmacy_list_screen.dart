import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_treatment_screen.dart';

class PharmacyListScreen extends StatefulWidget {
  const PharmacyListScreen({super.key});

  @override
  State<PharmacyListScreen> createState() => _PharmacyListScreenState();
}

class _PharmacyListScreenState extends State<PharmacyListScreen> {
  List<dynamic> _items = [];
  List<dynamic> _filteredItems = [];
  bool _isLoading = true;
  String? _error;
  final TextEditingController _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final response = await ApiService().dio.get('/pharmacy');
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = response.data;
            if (data is List) {
               _items = data;
            } else if (data is Map && data.containsKey('data')) {
               _items = data['data'];
            } else {
               _items = [];
            }
            _filteredItems = List.from(_items);
            _isLoading = false;
            _onSearchChanged(_searchController.text);
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل بيانات الصيدلية';
        _isLoading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل بيانات الصيدلية';
        _isLoading = false;
      });
    }
  }

  void _onSearchChanged(String query) {
    setState(() {
      if (query.isEmpty) {
        _filteredItems = List.from(_items);
      } else {
        _filteredItems = _items.where((item) {
          final patient = item['patientName']?.toString().toLowerCase() ?? '';
          final medicine = item['medicineName']?.toString().toLowerCase() ?? '';
          return patient.contains(query.toLowerCase()) || medicine.contains(query.toLowerCase());
        }).toList();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'الصيدلية'),
      body: Column(
        children: [
          if (!_isLoading && _error == null && _items.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(16.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextField(
                    controller: _searchController,
                    onChanged: _onSearchChanged,
                    style: const TextStyle(color: Colors.white),
                    decoration: InputDecoration(
                      hintText: 'البحث باسم المريض أو العلاج...',
                      hintStyle: const TextStyle(color: Colors.white38),
                      prefixIcon: const Icon(Icons.search, color: Color(0xFF10B981)),
                      suffixIcon: _searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear, color: Colors.white54),
                              onPressed: () {
                                _searchController.clear();
                                _onSearchChanged('');
                              },
                            )
                          : null,
                      filled: true,
                      fillColor: const Color(0xFF111C2E),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8.0),
                    child: Text(
                      'تم العثور على ${_filteredItems.length} سجل',
                      style: const TextStyle(color: Colors.white38, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
                : _error != null
                    ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
                    : _items.isEmpty
                        ? PremiumEmptyState(
                            title: 'لا توجد بيانات مسجلة بالصيدلية',
                            icon: Icons.local_pharmacy,
                            actionLabel: 'صرف علاج جديد',
                            onAction: () async {
                              final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => const AddTreatmentScreen()));
                              if (result == true) _fetchData();
                            },
                          )
                        : RefreshIndicator(
                            color: const Color(0xFF10B981),
                            backgroundColor: const Color(0xFF111C2E),
                            onRefresh: _fetchData,
                            child: ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                              itemCount: _filteredItems.length,
                              itemBuilder: (context, index) {
                                final f = _filteredItems[index];
                                return PremiumListCard(
                                  title: 'المريض: ${f['patientName'] ?? ''}',
                                  subtitle: 'الدواء: ${f['medicineName'] ?? ''} | السعر: ${f['price'] ?? 0}',
                                  icon: Icons.medication,
                                  iconColor: Colors.pinkAccent,
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}
