import { Project, SyntaxKind } from "ts-morph";
import * as path from "path";

const project = new Project({ tsConfigFilePath: path.join(__dirname, "../tsconfig.json") });
const sourceFiles = project.getSourceFiles("app/api/**/route.ts");
let modifiedCount = 0;

sourceFiles.forEach(sourceFile => {
  let fileModified = false;
  const functions = sourceFile.getFunctions().filter(f => f.isExported() && ["GET", "POST", "PUT", "DELETE", "PATCH"].includes(f.getName()!));
  
  functions.forEach(f => {
    const body = f.getBody();
    if (!body || body.getKind() !== SyntaxKind.Block) return;

    // We skip if the body is EXACTLY one statement and it's a try-catch block.
    // Since some files might have other logic before the try-catch, wrapping everything in try-catch is safer.
    const block = body.asKind(SyntaxKind.Block);
    if (!block) return;
    const statements = block.getStatements();
    
    // Check if the first statement is already our specific try-catch or if it's fully wrapped
    if (statements.length === 1 && statements[0].getKind() === SyntaxKind.TryStatement) {
      // It's fully wrapped, let's just make sure it returns 503 on P1001
      const catchClause = statements[0].asKind(SyntaxKind.TryStatement)?.getCatchClause();
      if (catchClause) {
        const catchBodyText = catchClause.getBlock().getText();
        if (catchBodyText.includes("503") || catchBodyText.includes("P1001")) {
          return; // Already wrapped and handles P1001
        }
      }
    }

    const bodyText = statements.map(s => s.getText()).join("\n  ");
    
    body.replaceWithText(`{\n  try {\n  ${bodyText}\n  } catch (error) {\n    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));\n    if (isPrismaError) {\n      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });\n    }\n    console.error("API Error in ${f.getName()}:", error);\n    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });\n  }\n}`);
    fileModified = true;
  });

  if (fileModified) {
    const imports = sourceFile.getImportDeclarations();
    let hasNextResponse = false;
    
    for (const imp of imports) {
      if (imp.getModuleSpecifierValue() === "next/server") {
        const namedImports = imp.getNamedImports();
        if (namedImports.some(ni => ni.getName() === "NextResponse")) {
          hasNextResponse = true;
        } else {
          imp.addNamedImport("NextResponse");
          hasNextResponse = true;
        }
        break;
      }
    }
    
    if (!hasNextResponse) {
        sourceFile.addImportDeclaration({
            moduleSpecifier: "next/server",
            namedImports: ["NextResponse"]
        });
    }
    
    sourceFile.saveSync();
    modifiedCount++;
    console.log(`Updated ${sourceFile.getFilePath()}`);
  }
});

console.log(`Done. Wrapped functions in ${modifiedCount} files.`);
