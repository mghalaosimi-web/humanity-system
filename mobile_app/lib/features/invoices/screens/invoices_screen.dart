import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_colors.dart';
import '../providers/invoices_provider.dart';
import '../services/invoices_api_service.dart';
import '../widgets/add_transaction_bottom_sheet.dart';

class InvoicesScreen extends ConsumerWidget {
  const InvoicesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final invoicesState = ref.watch(invoicesProvider);

    return Scaffold(
      backgroundColor: Colors.transparent, // Background handled by parent stack in dashboard
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: const Text(
          "السجلات المالية",
          style: TextStyle(
            fontFamily: 'Cairo',
            fontSize: 20,
            fontWeight: FontWeight.w900,
            color: AppColors.textPrimary,
          ),
        ),
        centerTitle: true,
      ),
      body: RefreshIndicator(
        color: AppColors.cyanAccent,
        backgroundColor: AppColors.surface,
        onRefresh: () async {
          await ref.read(invoicesProvider.notifier).refresh();
        },
        child: invoicesState.when(
          loading: () => const Center(
            child: CircularProgressIndicator(color: AppColors.emeraldAccent),
          ),
          error: (err, stack) => Center(
            child: Text(
              err.toString(),
              style: const TextStyle(color: Colors.redAccent, fontFamily: 'Cairo'),
            ),
          ),
          data: (transactions) {
            if (transactions.isEmpty) {
              return const Center(
                child: Text(
                  "لا توجد حركات مالية مسجلة.",
                  style: TextStyle(color: AppColors.textMuted, fontFamily: 'Cairo'),
                ),
              );
            }

            return ListView.builder(
              padding: const EdgeInsets.only(left: 24, right: 24, top: 16, bottom: 120),
              physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
              itemCount: transactions.length,
              itemBuilder: (context, index) {
                final transaction = transactions[index];
                return _TransactionCard(transaction: transaction, index: index);
              },
            );
          },
        ),
      ),
      floatingActionButton: Padding(
        padding: const EdgeInsets.only(bottom: 90.0), // Padding to avoid overlapping with bottom nav
        child: Container(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: AppColors.cyanAccent.withOpacity(0.5),
                blurRadius: 20,
                spreadRadius: 2,
              )
            ],
          ),
          child: FloatingActionButton(
            backgroundColor: AppColors.surface,
            splashColor: AppColors.cyanAccent.withOpacity(0.3),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(30),
              side: BorderSide(color: AppColors.cyanAccent.withOpacity(0.5)),
            ),
            onPressed: () {
              // Open Bottom Sheet for New Transaction
              showModalBottomSheet(
                context: context,
                isScrollControlled: true,
                backgroundColor: Colors.transparent,
                builder: (_) => const AddTransactionBottomSheet(),
              );
            },
            child: const Icon(Icons.add, color: AppColors.cyanAccent, size: 28),
          ),
        ),
      ),
    );
  }
}

class _TransactionCard extends StatelessWidget {
  final TransactionModel transaction;
  final int index;

  const _TransactionCard({required this.transaction, required this.index});

  @override
  Widget build(BuildContext context) {
    final isReceipt = transaction.type == TransactionType.receipt;
    final color = isReceipt ? AppColors.emeraldAccent : Colors.redAccent;
    final icon = isReceipt ? Icons.arrow_downward_rounded : Icons.arrow_upward_rounded;
    
    final formattedAmount = transaction.amount.toStringAsFixed(0).replaceAllMapped(
          RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
          (Match m) => '${m[1]},',
        );

    // Date formatting (simple mock logic)
    final dateStr = "${transaction.date.day}/${transaction.date.month}/${transaction.date.year}";

    return Padding(
      padding: const EdgeInsets.only(bottom: 16.0),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
          child: Container(
            padding: const EdgeInsets.all(16.0),
            decoration: BoxDecoration(
              color: AppColors.surfaceGlass,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: color.withOpacity(0.2)),
            ),
            child: Row(
              children: [
                // Icon Section
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: color.withOpacity(0.3)),
                  ),
                  child: Icon(icon, color: color, size: 24),
                ),
                const SizedBox(width: 16),
                
                // Details Section
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        transaction.description,
                        style: const TextStyle(
                          fontFamily: 'Cairo',
                          color: AppColors.textPrimary,
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        "$dateStr • ${transaction.id}",
                        style: const TextStyle(
                          fontFamily: 'Urbanist',
                          color: AppColors.textMuted,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                
                // Amount Section
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      "${isReceipt ? '+' : '-'}\$$formattedAmount",
                      style: TextStyle(
                        fontFamily: 'Urbanist',
                        color: color,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}


