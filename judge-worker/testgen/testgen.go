package testgen

import (
	"fmt"
	"math/rand"
	"strings"
	"time"
)

// Config defines test case generator configuration
type Config struct {
	ProblemType       string   // Type of problem: "array", "string", "math", "graph", etc.
	Difficulty        string   // "easy", "medium", "hard"
	InputSize         int      // Size of input (e.g., array length, string length)
	MinValue          int      // Minimum value for numeric inputs
	MaxValue          int      // Maximum value for numeric inputs
	SpecialCases      []string // Special cases to include: "zero", "negative", "overflow", etc.
	TestCaseCount     int      // Number of test cases to generate
	IncludeSampleCase bool     // Whether to include sample test case(s)
}

// TestCase represents a generated test case
type TestCase struct {
	Input          string
	ExpectedOutput string
	IsHidden       bool
}

// DefaultConfig returns a default configuration for test case generation
func DefaultConfig() Config {
	return Config{
		ProblemType:       "array",
		Difficulty:        "medium",
		InputSize:         10,
		MinValue:          -100,
		MaxValue:          100,
		SpecialCases:      []string{"zero", "negative"},
		TestCaseCount:     10,
		IncludeSampleCase: true,
	}
}

// Generate generates test cases based on the provided configuration and solution function
func Generate(cfg Config, solutionFunc func(string) string) []TestCase {
	rand.Seed(time.Now().UnixNano())
	testCases := make([]TestCase, 0, cfg.TestCaseCount)

	// Adjust input size based on difficulty
	minSize, maxSize := getInputSizeRange(cfg.Difficulty, cfg.InputSize)

	// Generate test cases
	for i := 0; i < cfg.TestCaseCount; i++ {
		var input string

		// Check if we should include a special case
		if i < len(cfg.SpecialCases) {
			input = generateSpecialCase(cfg.ProblemType, cfg.SpecialCases[i], minSize, cfg.MinValue, cfg.MaxValue)
		} else {
			// Generate random input
			size := rand.Intn(maxSize-minSize+1) + minSize
			input = generateRandomInput(cfg.ProblemType, size, cfg.MinValue, cfg.MaxValue)
		}

		// Generate expected output using the solution function
		expectedOutput := solutionFunc(input)

		testCase := TestCase{
			Input:          input,
			ExpectedOutput: expectedOutput,
			IsHidden:       !cfg.IncludeSampleCase || (i > 0),
		}

		testCases = append(testCases, testCase)
	}

	return testCases
}

// getInputSizeRange returns the min and max input sizes based on difficulty
func getInputSizeRange(difficulty string, baseSize int) (int, int) {
	switch difficulty {
	case "easy":
		return baseSize / 2, baseSize
	case "medium":
		return baseSize, baseSize * 5
	case "hard":
		return baseSize * 2, baseSize * 10
	default:
		return baseSize, baseSize * 3
	}
}

// generateSpecialCase generates a special case test input
func generateSpecialCase(problemType, specialCase string, size, minVal, maxVal int) string {
	switch problemType {
	case "array":
		return generateArraySpecialCase(specialCase, size, minVal, maxVal)
	case "string":
		return generateStringSpecialCase(specialCase, size)
	case "math":
		return generateMathSpecialCase(specialCase, minVal, maxVal)
	default:
		return generateArraySpecialCase(specialCase, size, minVal, maxVal)
	}
}

// generateArraySpecialCase generates special case array inputs
func generateArraySpecialCase(specialCase string, size, minVal, maxVal int) string {
	arr := make([]int, size)

	switch specialCase {
	case "zero":
		// All zeros
		for i := range arr {
			arr[i] = 0
		}
	case "negative":
		// All negative
		for i := range arr {
			arr[i] = rand.Intn(minVal*-1) - 1
		}
	case "positive":
		// All positive
		for i := range arr {
			arr[i] = rand.Intn(maxVal) + 1
		}
	case "sorted_asc":
		// Sorted ascending
		for i := range arr {
			arr[i] = minVal + i*(maxVal-minVal)/size
		}
	case "sorted_desc":
		// Sorted descending
		for i := range arr {
			arr[i] = maxVal - i*(maxVal-minVal)/size
		}
	case "duplicate":
		// Array with duplicates
		val := rand.Intn(maxVal-minVal+1) + minVal
		for i := range arr {
			if rand.Float32() < 0.5 {
				arr[i] = val
			} else {
				arr[i] = rand.Intn(maxVal-minVal+1) + minVal
			}
		}
	case "single":
		// Array with single element
		return fmt.Sprintf("%d", rand.Intn(maxVal-minVal+1)+minVal)
	default:
		// Random array
		for i := range arr {
			arr[i] = rand.Intn(maxVal-minVal+1) + minVal
		}
	}

	// Convert array to string format
	var strArr []string
	for _, val := range arr {
		strArr = append(strArr, fmt.Sprintf("%d", val))
	}
	return strings.Join(strArr, " ")
}

// generateStringSpecialCase generates special case string inputs
func generateStringSpecialCase(specialCase string, size int) string {
	switch specialCase {
	case "empty":
		return ""
	case "single":
		return string('a' + rand.Intn(26))
	case "palindrome":
		chars := make([]rune, size)
		for i := 0; i < (size+1)/2; i++ {
			c := rune('a' + rand.Intn(26))
			chars[i] = c
			chars[size-1-i] = c
		}
		return string(chars)
	case "allsame":
		c := rune('a' + rand.Intn(26))
		return strings.Repeat(string(c), size)
	default:
		chars := make([]rune, size)
		for i := range chars {
			chars[i] = rune('a' + rand.Intn(26))
		}
		return string(chars)
	}
}

// generateMathSpecialCase generates special case numeric inputs
func generateMathSpecialCase(specialCase string, minVal, maxVal int) string {
	switch specialCase {
	case "zero":
		return "0"
	case "one":
		return "1"
	case "negative":
		return fmt.Sprintf("%d", rand.Intn(minVal*-1)-1)
	case "positive":
		return fmt.Sprintf("%d", rand.Intn(maxVal)+1)
	case "min":
		return fmt.Sprintf("%d", minVal)
	case "max":
		return fmt.Sprintf("%d", maxVal)
	default:
		return fmt.Sprintf("%d", rand.Intn(maxVal-minVal+1)+minVal)
	}
}

// generateRandomInput generates random test input based on problem type
func generateRandomInput(problemType string, size, minVal, maxVal int) string {
	switch problemType {
	case "array":
		return generateRandomArray(size, minVal, maxVal)
	case "string":
		return generateRandomString(size)
	case "math":
		return fmt.Sprintf("%d", rand.Intn(maxVal-minVal+1)+minVal)
	default:
		return generateRandomArray(size, minVal, maxVal)
	}
}

// generateRandomArray generates a random array of integers
func generateRandomArray(size, minVal, maxVal int) string {
	arr := make([]int, size)
	for i := range arr {
		arr[i] = rand.Intn(maxVal-minVal+1) + minVal
	}

	var strArr []string
	for _, val := range arr {
		strArr = append(strArr, fmt.Sprintf("%d", val))
	}
	return strings.Join(strArr, " ")
}

// generateRandomString generates a random string
func generateRandomString(size int) string {
	chars := make([]rune, size)
	for i := range chars {
		chars[i] = rune('a' + rand.Intn(26))
	}
	return string(chars)
}
