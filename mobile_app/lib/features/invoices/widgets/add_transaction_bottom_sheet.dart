import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../../../shared/widgets/glass_snackbar.dart';
import '../services/invoices_api_service.dart';
import '../providers/invoices_provider.dart';
import '../../dashboard/providers/dashboard_provider.dart';

class AddTransactionBottomSheet extends ConsumerStatefulWidget {
  const AddTransactionBottomSheet({super.key});

  @override
  ConsumerState<AddTransactionBottomSheet> createState() => _AddTransactionBottomSheetState();
}

class _AddTransactionBottomSheetState extends ConsumerState<AddTransactionBottomSheet> {
  TransactionType _selectedType = TransactionType.receipt;
  final _amountController = TextEditingController();
  final _descController = TextEditingController();
  bool _isLoading = false;

  @override
  void dispose() {
    _amountController.dispose();
    _descController.dispose();
    super.dispose();
  }

  void _submit() async {
    final amountText = _amountController.text.trim();
    final desc = _descController.text.trim();

    if (amountText.isEmpty || desc.isEmpty) {
      GlassSnackBar.show(context, 'الرجاء تعبئة كافة الحقول.', isError: true);
      return;
    }

    final amount = double.tryParse(amountText);
    if (amount == null || amount <= 0) {
      GlassSnackBar.show(context, 'الرجاء إدخال مبلغ صحيح.', isError: true);
      return;
    }

    setState(() => _isLoading = true);

    try {
      final service = ref.read(invoicesApiServiceProvider);
      await service.createTransaction(
        type: _selectedType,
        amount: amount,
        description: desc,
      );

      if (mounted) {
        // Show Success
        GlassSnackBar.show(context, 'تم حفظ السجل المالي بنجاح.');
        
        // Refresh Providers to show new balance and transaction
        ref.read(invoicesProvider.notifier).refresh();
        ref.read(dashboardProvider.notifier).refresh();
        
        // Close Bottom Sheet
        Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) {
        GlassSnackBar.show(context, e.toString(), isError: true);
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Determine current theme colors based on type
    final isReceipt = _selectedType == TransactionType.receipt;
    final activeColor = isReceipt ? AppColors.emeraldAccent : Colors.redAccent;

    return Padding(
      // Padding for keyboard
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(32),
          topRight: Radius.circular(32),
        ),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
          child: Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: AppColors.surfaceGlass,
              border: Border(
                top: BorderSide(color: activeColor.withOpacity(0.3), width: 1.5),
              ),
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Drag Handle
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.textMuted.withOpacity(0.5),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  const SizedBox(height: 24),
                  
                  // Title
                  const Text(
                    "إضافة سجل مالي",
                    style: TextStyle(
                      fontFamily: 'Cairo',
                      color: AppColors.textPrimary,
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Toggle Button (Receipt vs Payment)
                  Container(
                    height: 50,
                    decoration: BoxDecoration(
                      color: Colors.black26,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white10),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _selectedType = TransactionType.receipt),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 300),
                              decoration: BoxDecoration(
                                color: isReceipt ? AppColors.emeraldAccent.withOpacity(0.2) : Colors.transparent,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: isReceipt ? AppColors.emeraldAccent.withOpacity(0.5) : Colors.transparent,
                                ),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                "إيراد (سند قبض)",
                                style: TextStyle(
                                  fontFamily: 'Cairo',
                                  color: isReceipt ? AppColors.emeraldAccent : AppColors.textMuted,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ),
                        ),
                        Expanded(
                          child: GestureDetector(
                            onTap: () => setState(() => _selectedType = TransactionType.payment),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 300),
                              decoration: BoxDecoration(
                                color: !isReceipt ? Colors.redAccent.withOpacity(0.2) : Colors.transparent,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: !isReceipt ? Colors.redAccent.withOpacity(0.5) : Colors.transparent,
                                ),
                              ),
                              alignment: Alignment.center,
                              child: Text(
                                "مصروف (سند صرف)",
                                style: TextStyle(
                                  fontFamily: 'Cairo',
                                  color: !isReceipt ? Colors.redAccent : AppColors.textMuted,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Amount Field
                  _GlowingFormField(
                    controller: _amountController,
                    label: "المبلغ",
                    icon: Icons.attach_money,
                    activeColor: activeColor,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  ),
                  const SizedBox(height: 16),

                  // Description Field
                  _GlowingFormField(
                    controller: _descController,
                    label: "البيان (الوصف)",
                    icon: Icons.description_outlined,
                    activeColor: activeColor,
                  ),
                  const SizedBox(height: 32),

                  // Submit Button
                  GestureDetector(
                    onTap: _isLoading ? null : _submit,
                    child: Container(
                      height: 56,
                      decoration: BoxDecoration(
                        color: activeColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: activeColor.withOpacity(0.5)),
                        boxShadow: [
                          BoxShadow(
                            color: activeColor.withOpacity(0.3),
                            blurRadius: 20,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Center(
                        child: _isLoading
                            ? SizedBox(
                                width: 24,
                                height: 24,
                                child: CircularProgressIndicator(
                                  color: activeColor,
                                  strokeWidth: 2.5,
                                ),
                              )
                            : Text(
                                "اعتماد السند",
                                style: TextStyle(
                                  fontFamily: 'Cairo',
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: activeColor,
                                ),
                              ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _GlowingFormField extends StatefulWidget {
  final TextEditingController controller;
  final String label;
  final IconData icon;
  final Color activeColor;
  final TextInputType keyboardType;

  const _GlowingFormField({
    required this.controller,
    required this.label,
    required this.icon,
    required this.activeColor,
    this.keyboardType = TextInputType.text,
  });

  @override
  State<_GlowingFormField> createState() => _GlowingFormFieldState();
}

class _GlowingFormFieldState extends State<_GlowingFormField> {
  final FocusNode _focusNode = FocusNode();
  bool _isFocused = false;

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      setState(() {
        _isFocused = _focusNode.hasFocus;
      });
    });
  }

  @override
  void dispose() {
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 300),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.02),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: _isFocused ? widget.activeColor : Colors.white.withOpacity(0.1),
          width: _isFocused ? 1.5 : 1.0,
        ),
        boxShadow: _isFocused
            ? [
                BoxShadow(
                  color: widget.activeColor.withOpacity(0.15),
                  blurRadius: 15,
                  spreadRadius: 1,
                )
              ]
            : [],
      ),
      child: TextField(
        controller: widget.controller,
        focusNode: _focusNode,
        keyboardType: widget.keyboardType,
        style: const TextStyle(color: AppColors.textPrimary, fontFamily: 'Urbanist'),
        decoration: InputDecoration(
          labelText: widget.label,
          labelStyle: TextStyle(
            fontFamily: 'Cairo',
            color: _isFocused ? widget.activeColor : AppColors.textMuted,
          ),
          prefixIcon: Icon(
            widget.icon,
            color: _isFocused ? widget.activeColor : AppColors.textMuted,
            size: 20,
          ),
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        ),
      ),
    );
  }
}
