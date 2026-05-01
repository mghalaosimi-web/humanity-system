import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_list_card.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_error_state.dart';

class FoodBasketsListScreen extends StatefulWidget {
  const FoodBasketsListScreen({super.key});

  @override
  State<FoodBasketsListScreen> createState() => _FoodBasketsListScreenState();
}

class _FoodBasketsListScreenState extends State<FoodBasketsListScreen> {
  List<dynamic> _items = [];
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
            _isLoading = false;
          });
        }
      }
    } on DioException catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل السلات الغذائية');
    } catch (e) {
      if (mounted) setState(() => _error = 'تعذر تحميل السلات الغذائية');
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'السلات الغذائية'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFF10B981)))
          : _error != null
              ? PremiumErrorState(subtitle: _error!, onRetry: _fetchData)
              : _items.isEmpty
                  ? const PremiumEmptyState(title: 'لا توجد بيانات للسلات الغذائية', icon: Icons.shopping_basket)
                  : RefreshIndicator(
                      color: const Color(0xFF10B981),
                      backgroundColor: const Color(0xFF111C2E),
                      onRefresh: _fetchData,
                      child: ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _items.length,
                        itemBuilder: (context, index) {
                          final f = _items[index];
                          return PremiumListCard(
                            title: 'السلة: ${f['name'] ?? ''}',
                            subtitle: 'الكمية: ${f['quantity'] ?? 0} | التكلفة: ${f['totalPrice'] ?? 0}',
                            icon: Icons.shopping_basket,
                            iconColor: Colors.amber,
                          );
                        },
                      ),
                    ),
    );
  }
}
