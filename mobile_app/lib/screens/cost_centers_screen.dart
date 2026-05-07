import 'package:flutter/material.dart';

import '../components/premium_app_header.dart';
import '../components/premium_empty_state.dart';
import '../components/premium_list_card.dart';
import '../components/premium_scaffold.dart';
import '../services/api_service.dart';
import '../utils/text_utils.dart';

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

  void _showCenterDetails(Map<String, dynamic> center) {
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFF111C2E),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(asText(center['name']), style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 12),
            Text('الحالة: ${center['isActive'] == true ? 'فعال' : 'غير فعال'}', style: const TextStyle(color: Colors.white70)),
            if (center['description'] != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(asText(center['description']), style: const TextStyle(color: Colors.white54)),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return PremiumScaffold(
      appBar: const PremiumAppHeader(title: 'مراكز التكلفة'),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Color(0xFFF5B942)))
          : _centers.isEmpty
              ? const PremiumEmptyState(
                  title: 'لا يوجد مراكز تكلفة',
                  icon: Icons.business_center_outlined,
                )
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _centers.length,
                  itemBuilder: (context, index) {
                    final center = Map<String, dynamic>.from(_centers[index] as Map);
                    return PremiumListCard(
                      title: asText(center['name']),
                      subtitle: 'الحالة: ${center['isActive'] == true ? 'فعال' : 'غير فعال'}',
                      icon: Icons.business_center_outlined,
                      iconColor: const Color(0xFFF5B942),
                      onTap: () => _showCenterDetails(center),
                    );
                  },
                ),
    );
  }
}
