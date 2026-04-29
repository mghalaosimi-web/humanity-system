import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';
import 'add_prisoner_screen.dart';

class PrisonersListScreen extends StatefulWidget {
  const PrisonersListScreen({super.key});

  @override
  State<PrisonersListScreen> createState() => _PrisonersListScreenState();
}

class _PrisonersListScreenState extends State<PrisonersListScreen> {
  List<dynamic> _prisoners = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchPrisoners();
  }

  Future<void> _fetchPrisoners() async {
    setState(() => _isLoading = true);
    try {
      final response = await ApiService().dio.get('/prisoners');
      if (response.statusCode == 200) {
        setState(() {
          _prisoners = response.data;
        });
      }
    } on DioException catch (e) {
      print('Error fetching prisoners: $e');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : _prisoners.isEmpty
              ? const Center(child: Text('لا يوجد سجناء'))
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _prisoners.length,
                  itemBuilder: (context, index) {
                    final p = _prisoners[index];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: const Color(0xFF10B981),
                          child: Text(
                            p['name']?.substring(0, 1) ?? '?',
                            style: const TextStyle(color: Colors.white),
                          ),
                        ),
                        title: Text(
                          p['name'] ?? 'بدون اسم',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        subtitle: Text(p['charge'] ?? p['prisonName'] ?? 'لا يوجد بيانات'),
                        trailing: const Icon(Icons.arrow_forward_ios, size: 16),
                        onTap: () {
                          // TODO: Navigate to detail
                        },
                      ),
                    );
                  },
                ),
      floatingActionButton: FloatingActionButton(
        onPressed: () async {
          final result = await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const AddPrisonerScreen()),
          );
          if (result == true) {
            _fetchPrisoners(); // refresh
          }
        },
        backgroundColor: const Color(0xFF10B981),
        child: const Icon(Icons.add, color: Colors.white),
      ),
    );
  }
}
