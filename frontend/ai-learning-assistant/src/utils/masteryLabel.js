//Turns a sub-topic percentage into its mastery label and colours
export const getOverallPercentageColour = (score) => {
    if (score >= 70) {
        return {
            bar: '#7c3aed',
            bg: "bg-purple-100",
            text: "text-purple-700",
            label: "Mastered"
        };
    } else if (score >= 50) {
        return {
            bar: '#f59e0b',
            bg: "bg-yellow-100",
            text: "text-yellow-700",
            label: "In Progress"
        };
    } else {
        return {
            bar: '#ef4444',
            bg: "bg-red-100",
            text: "text-red-600",
            label: "Not Good"
        }
    }
}