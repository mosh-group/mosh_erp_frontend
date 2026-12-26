import Foundation

@main
struct Check {
    static func main() throws {
        let input = CommandLine.arguments.dropFirst()
        let roots = input.compactMap(NetworkPath.init)
        guard !roots.isEmpty, roots.count == input.count else {
            FileHandle.standardError.write(Data("Specify each approved root as a separate UNC path, e.g. '\\\\server\\Share'.\n".utf8))
            exit(2)
        }
        try testPaths()
        try testFiles()
        for root in roots { print(root.unc) }
    }
}
