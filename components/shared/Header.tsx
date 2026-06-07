import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Home, Users } from "lucide-react"

export function Header() {
  const pathname = usePathname()

  const isHomePage = pathname === '/'
  const isCasesPage = pathname === '/cases'
  const isCaseDetailPage = pathname?.startsWith('/cases/') && pathname !== '/cases'
  const isNewCasePage = pathname === '/cases/new'

  return (
    <header className="bg-white shadow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            
            {/* Back/Navigation buttons */}
            {isCaseDetailPage && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cases" className="flex items-center">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Cases
                </Link>
              </Button>
            )}
            
            {isNewCasePage && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cases" className="flex items-center">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Cases
                </Link>
              </Button>
            )}

            {/* Main title */}
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Housing Assessment Workspace
              </h1>
              <p className="mt-2 text-gray-600">
                Local casework prototype for draft assessments and officer review
              </p>
            </div>
          </div>
          
          {/* Navigation links */}
          <div className="flex items-center space-x-4">
            <Button 
              variant={isHomePage ? "default" : "ghost"} 
              size="sm" 
              asChild
            >
              <Link href="/" className="flex items-center">
                <Home className="h-4 w-4 mr-2" />
                Home
              </Link>
            </Button>
            
            <Button 
              variant={isCasesPage || isCaseDetailPage || isNewCasePage ? "default" : "ghost"} 
              size="sm" 
              asChild
            >
              <Link href="/cases" className="flex items-center">
                <Users className="h-4 w-4 mr-2" />
                Cases
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </header>
  )
}
