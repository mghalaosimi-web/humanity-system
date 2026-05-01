import 'package:flutter/material.dart';
import 'package:dio/dio.dart';
import '../services/api_service.dart';

class GenericListScreen extends StatefulWidget {
  final String title;
  final String endpoint;
  final String dataKey;
  final String titleField;
  final String subtitleField;
  final Color avatarColor;
  final IconData defaultIcon;

  const GenericListScreen({
    super.key,
    required this.title,
    required this.endpoint,
    this.dataKey = 'data',
    required this.titleField,
    required this.subtitleField,
    required this.avatarColor,
    this.defaultIcon = Icons.list,
  });

  @override
  State<GenericListScreen> createState() => _GenericListScreenState();
}

class _GenericListScreenState extends State<GenericListScreen> {
  List<dynamic> _items = [];
  bool _isLoading = true;
  String? _error;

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
      final dio = ApiService().dio;
      print('${widget.endpoint}_URL: ${dio.options.baseUrl}${widget.endpoint}');
      final response = await dio.get(widget.endpoint);
      print('${widget.endpoint}_STATUS: ${response.statusCode}');
      print('${widget.endpoint}_RESPONSE: ${response.data}');

      if (response.statusCode == 200) {
        setState(() {
          final data = response.data;
          if (data is List) {
             _items = data;
          } else if (data is Map && data.containsKey(widget.dataKey)) {
             _items = data[widget.dataKey];
          } else if (data is Map && data.containsKey('data')) {
             _items = data['data'];
          } else {
             _items = [];
          }
        });
      }
    } on DioException catch (e) {
      print('${widget.endpoint}_STATUS: ${e.response?.statusCode}');
      print('${widget.endpoint}_RESPONSE: ${e.response?.data}');
      String errorMessage = 'تعذر تحميل البيانات';
      if (e.response?.statusCode == 401 || e.response?.statusCode == 403) {
        errorMessage = 'الجلسة غير صالحة أو لا توجد صلاحية';
      }
      setState(() => _error = errorMessage);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(errorMessage)));
      }
    } catch (e) {
      print('Error fetching data: $e');
      setState(() => _error = 'تعذر تحميل البيانات');
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.title),
        backgroundColor: const Color(0xFF1E293B),
      ),
      body: _isLoading
          ? const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CircularProgressIndicator(),
                  SizedBox(height: 16),
                  Text('جاري تحميل البيانات'),
                ],
              ),
            )
          : _error != null
              ? Center(child: Text(_error!, style: const TextStyle(color: Colors.red, fontSize: 16)))
              : _items.isEmpty
                  ? const Center(child: Text('لا توجد بيانات'))
                  : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: _items.length,
                  itemBuilder: (context, index) {
                    final item = _items[index];
                    final titleText = item[widget.titleField]?.toString() ?? 'بدون اسم';
                    final subtitleText = item[widget.subtitleField]?.toString() ?? 'لا توجد بيانات';
                    
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      color: const Color(0xFF1E293B),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      elevation: 4,
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: widget.avatarColor,
                          child: Icon(widget.defaultIcon, color: Colors.white, size: 20),
                        ),
                        title: Text(
                          titleText,
                          style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white),
                        ),
                        subtitle: Text(
                          subtitleText,
                          style: const TextStyle(color: Colors.grey),
                        ),
                        trailing: const Icon(Icons.arrow_forward_ios, size: 16, color: Colors.grey),
                        onTap: () {
                          // Placeholder for Phase 3 details
                        },
                      ),
                    );
                  },
                ),
    );
  }
}
