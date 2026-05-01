import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';
import 'add_food_basket_screen.dart';

class FoodBasketsListScreen extends StatefulWidget {
  const FoodBasketsListScreen({super.key});

  @override
  State<FoodBasketsListScreen> createState() => _FoodBasketsListScreenState();
}

class _FoodBasketsListScreenState extends State<FoodBasketsListScreen> {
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
      final response = await ApiService().dio.get('/food-baskets');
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
        _error = 'تعذر تحميل بيانات السلات الغذائية';
        _isLoading = false;
      });
    } catch (e) {
      if (mounted) setState(() {
        _error = 'تعذر تحميل بيانات السلات الغذائية';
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
          final beneficiary = item['beneficiary']?.toString().toLowerCase() ?? '';
          final location = item['location']?.toString().toLowerCase() ?? '';
          return beneficiary.contains(query.toLowerCase()) || location.contains(query.toLowerCase());
        }).toList();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'السلات الغذائية'),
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
                      hintText: 'البحث باسم المستفيد أو الموقع...',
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
                            title: 'لا توجد سلات غذائية مسجلة',
                            icon: Icons.shopping_basket,
                            actionLabel: 'إضافة سلة غذائية جديدة',
                            onAction: () async {
                              final result = await Navigator.push(context, MaterialPageRoute(builder: (_) => const AddFoodBasketScreen()));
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
                                  title: 'المستفيد: ${f['beneficiary'] ?? ''}',
                                  subtitle: 'الموقع: ${f['location'] ?? ''} | الحجم: ${f['basketSize'] ?? ''}',
                                  icon: Icons.shopping_basket,
                                  iconColor: Colors.amber,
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
