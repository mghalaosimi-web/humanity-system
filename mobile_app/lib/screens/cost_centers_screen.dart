import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../components/premium_scaffold.dart';
import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';

class CostCentersScreen extends StatefulWidget {
  const CostCentersScreen({super.key});

  @override
  State<CostCentersScreen> createState() => _CostCentersScreenState();
}

class _CostCentersScreenState extends State<CostCentersScreen> {
  List<dynamic> _centers = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchCenters();
  }

  Future<void> _fetchCenters() async {
    setState(() => _isLoading = true);
    final data = await ApiService().getCostCenters();
    if (mounted) {
      setState(() {
        _centers = data;
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'مراكز التكلفة'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFFF5B942)))
          : _centers.isEmpty
              ? PremiumEmptyState(
                  title: 'لا يوجد مراكز تكلفة',
                  icon: Icons.business_center_outlined,
                  actionLabel: 'إضافة مركز تكلفة',
                  onAction: () {},
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _centers.length,
                  itemBuilder: (context, index) {
                    final center = _centers[index];
                    return Card(
                      color: const Color(0xFF0B1D2A),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      margin: const EdgeInsets.only(bottom: 8),
                      child: ListTile(
                        leading: const Icon(Icons.business_center, color: Color(0xFFF5B942)),
                        title: Text(center['name'], style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                        subtitle: Text('فعال: ${center['isActive']}', style: const TextStyle(color: Colors.white54, fontSize: 12)),
                        trailing: const Icon(Icons.chevron_right, color: Colors.white54),
                        onTap: () {},
                      ),
                    );
                  },
                ),
    );
  }
}
